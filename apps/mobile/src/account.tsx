import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  STORAGE_KEY,
  mergeStates,
  parseState,
  useStore,
  type MobileState,
} from './state';
import {
  cloudConfigured,
  fetchCloudState,
  getCloudClient,
  getCloudSession,
  pushCloudState,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
  type AuthResult,
} from './cloud';
import { exportJson, isNativeApp, readLocalJson, writeLocalJson } from './localFile';

export type CloudStatus =
  | 'disabled'
  | 'signed_out'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface AccountValue {
  configured: boolean;
  native: boolean;
  email: string | null;
  status: CloudStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  exportPreferences: () => Promise<void>;
  importPreferences: (file: File) => Promise<{ ok: boolean; error?: string }>;
}

const AccountContext = createContext<AccountValue | null>(null);

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Could not reach the cloud.';
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { state, replaceState } = useStore();
  const stateRef = useRef<MobileState>(state);
  stateRef.current = state;
  const readyRef = useRef(false);
  const hadLocalSaveAtMount = useRef(
    typeof window === 'undefined' || window.localStorage.getItem(STORAGE_KEY) !== null,
  );
  const fileChecked = useRef(false);

  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<CloudStatus>(
    cloudConfigured ? 'connecting' : 'disabled',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const restoreFromCloud = useCallback(
    async (activeSession: Session) => {
      setStatus('connecting');
      setSyncError(null);
      try {
        const remoteRaw = await fetchCloudState(activeSession.user.id);
        const remote = parseState(remoteRaw);
        const current = stateRef.current;
        const merged = remote ? mergeStates(current, remote) : current;
        if (JSON.stringify(merged) !== JSON.stringify(current)) {
          replaceState(merged);
        }
        await pushCloudState(activeSession.user.id, merged);
        readyRef.current = true;
        setStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (error) {
        readyRef.current = true;
        setStatus('offline');
        setSyncError(messageOf(error));
      }
    },
    [replaceState],
  );

  // Restore a Supabase session on launch and pull the cloud save.
  useEffect(() => {
    if (!cloudConfigured || !getCloudClient()) return;
    let cancelled = false;

    void (async () => {
      const activeSession = await getCloudSession();
      if (cancelled) return;
      if (!activeSession) {
        setStatus('signed_out');
        return;
      }
      setSession(activeSession);
      await restoreFromCloud(activeSession);
    })();

    return () => {
      cancelled = true;
    };
  }, [restoreFromCloud]);

  // Fall back to the JSON file if this is a fresh install with no localStorage.
  useEffect(() => {
    if (!isNativeApp() || hadLocalSaveAtMount.current) {
      fileChecked.current = true;
      return;
    }
    let cancelled = false;
    void readLocalJson().then((raw) => {
      if (cancelled) return;
      fileChecked.current = true;
      const parsed = parseState(raw);
      if (parsed) {
        replaceState(parsed);
        hadLocalSaveAtMount.current = true;
      } else {
        // First launch: create the JSON file now instead of waiting for a change.
        void writeLocalJson(stateRef.current);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [replaceState]);

  // Always mirror the local save to a JSON file on phones.
  useEffect(() => {
    if (!isNativeApp()) return;
    // Never overwrite the file with defaults before the first-launch read finishes.
    if (!hadLocalSaveAtMount.current && !fileChecked.current) return;
    const timer = window.setTimeout(() => {
      void writeLocalJson(state);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Debounced cloud push after any local change.
  useEffect(() => {
    if (!cloudConfigured || !session || !readyRef.current) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        setStatus('syncing');
        try {
          await pushCloudState(session.user.id, stateRef.current);
          setStatus('synced');
          setLastSyncedAt(new Date().toISOString());
          setSyncError(null);
        } catch (error) {
          setStatus('offline');
          setSyncError(messageOf(error));
        }
      })();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [state, session]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await signInWithEmail(email, password);
      if (result.error) return result;
      const activeSession = await getCloudSession();
      if (!activeSession) return { error: 'Could not start a session. Try again.' };
      setSession(activeSession);
      await restoreFromCloud(activeSession);
      return {};
    },
    [restoreFromCloud],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const result = await signUpWithEmail(email, password);
      if (result.error) return result;
      if (result.needsConfirmation) return result;
      const activeSession = await getCloudSession();
      if (!activeSession) return { needsConfirmation: true };
      setSession(activeSession);
      await restoreFromCloud(activeSession);
      return {};
    },
    [restoreFromCloud],
  );

  const signOut = useCallback(async () => {
    readyRef.current = false;
    await signOutCloud();
    setSession(null);
    setStatus('signed_out');
    setLastSyncedAt(null);
    setSyncError(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!session) return;
    setStatus('syncing');
    setSyncError(null);
    try {
      await pushCloudState(session.user.id, stateRef.current);
      readyRef.current = true;
      setStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (error) {
      setStatus('offline');
      setSyncError(messageOf(error));
    }
  }, [session]);

  // Retry as soon as the phone comes back online.
  useEffect(() => {
    if (!session) return;
    const onOnline = () => {
      if (status === 'offline' || status === 'error') void syncNow();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [session, status, syncNow]);

  const exportPreferences = useCallback(async () => {
    await exportJson({
      app: 'TasteChef',
      exportedAt: new Date().toISOString(),
      state: stateRef.current,
    });
  }, []);

  const importPreferences = useCallback(
    async (file: File) => {
      try {
        const raw = JSON.parse(await file.text()) as unknown;
        const candidate =
          raw && typeof raw === 'object' && 'state' in raw
            ? (raw as { state: unknown }).state
            : raw;
        const parsed = parseState(candidate);
        if (!parsed) {
          return { ok: false, error: 'That file is not a TasteChef preferences backup.' };
        }
        replaceState(parsed);
        return { ok: true };
      } catch {
        return { ok: false, error: 'That file is not valid JSON.' };
      }
    },
    [replaceState],
  );

  const value = useMemo<AccountValue>(
    () => ({
      configured: cloudConfigured,
      native: isNativeApp(),
      email: session?.user.email ?? null,
      status,
      lastSyncedAt,
      syncError,
      signIn,
      signUp,
      signOut,
      syncNow,
      exportPreferences,
      importPreferences,
    }),
    [
      status,
      lastSyncedAt,
      syncError,
      signIn,
      signUp,
      signOut,
      syncNow,
      exportPreferences,
      importPreferences,
      session,
    ],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount must be used inside AccountProvider');
  return account;
}
