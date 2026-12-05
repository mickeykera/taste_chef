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
import {
  STORAGE_KEY,
  mergeStates,
  parseState,
  useStore,
  type MobileState,
} from './state';
import {
  cloudConfigured,
  cloudProviderLabel,
  fetchCloudStates,
  getCloudIdentity,
  pushCloudState,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
  supabaseConfigured,
  type AuthResult,
  type CloudIdentity,
} from './cloud';
import { firebaseConfigured } from './firebaseCloud';
import { exportJson, isNativeApp, readLocalJson, writeLocalJson } from './localFile';

export type CloudStatus =
  | 'disabled'
  | 'signed_out'
  | 'connecting'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudProviders {
  supabase: boolean;
  firebase: boolean;
  label: string;
}

export interface AccountValue {
  configured: boolean;
  providers: CloudProviders;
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

function mergeRemoteStates(current: MobileState, remotes: unknown[]): MobileState {
  let merged = current;
  for (const remote of remotes) {
    const parsed = parseState(remote);
    if (parsed) merged = mergeStates(merged, parsed);
  }
  return merged;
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

  const [identity, setIdentity] = useState<CloudIdentity | null>(null);
  const [status, setStatus] = useState<CloudStatus>(
    cloudConfigured ? 'connecting' : 'disabled',
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const restoreFromCloud = useCallback(
    async (activeIdentity: CloudIdentity) => {
      setStatus('connecting');
      setSyncError(null);
      try {
        const { states, errors } = await fetchCloudStates(activeIdentity);
        const current = stateRef.current;
        const merged = mergeRemoteStates(
          current,
          states.map((remote) => remote.state),
        );
        if (JSON.stringify(merged) !== JSON.stringify(current)) {
          replaceState(merged);
        }

        const pushed = await pushCloudState(activeIdentity, merged);
        readyRef.current = true;
        setLastSyncedAt(new Date().toISOString());

        const problems = [...errors, ...pushed.errors];
        if (problems.length > 0) {
          setStatus(pushed.synced > 0 ? 'synced' : 'offline');
          setSyncError(problems.join(' · '));
        } else {
          setStatus('synced');
          setSyncError(null);
        }
      } catch (error) {
        readyRef.current = true;
        setStatus('offline');
        setSyncError(messageOf(error));
      }
    },
    [replaceState],
  );

  // Restore the Supabase/Firebase session on launch and pull every cloud save.
  useEffect(() => {
    if (!cloudConfigured) return;
    let cancelled = false;

    void (async () => {
      const activeIdentity = await getCloudIdentity();
      if (cancelled) return;
      if (!activeIdentity) {
        setStatus('signed_out');
        return;
      }
      setIdentity(activeIdentity);
      await restoreFromCloud(activeIdentity);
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

  // Debounced cloud push after any local change. Every configured backend gets
  // the same snapshot; one failing backend does not stop the other.
  useEffect(() => {
    if (!cloudConfigured || !identity || !readyRef.current) return;
    const timer = window.setTimeout(() => {
      void (async () => {
        setStatus('syncing');
        try {
          const result = await pushCloudState(identity, stateRef.current);
          setLastSyncedAt(new Date().toISOString());
          if (result.errors.length > 0) {
            setStatus(result.synced > 0 ? 'synced' : 'offline');
            setSyncError(result.errors.join(' · '));
          } else {
            setStatus('synced');
            setSyncError(null);
          }
        } catch (error) {
          setStatus('offline');
          setSyncError(messageOf(error));
        }
      })();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [state, identity]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await signInWithEmail(email, password);
      if (result.error) return result;
      const activeIdentity = await getCloudIdentity();
      if (!activeIdentity) return { error: 'Could not start a session. Try again.' };
      setIdentity(activeIdentity);
      await restoreFromCloud(activeIdentity);
      return result;
    },
    [restoreFromCloud],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      const result = await signUpWithEmail(email, password);
      if (result.error) return result;
      if (result.needsConfirmation) return result;
      const activeIdentity = await getCloudIdentity();
      if (!activeIdentity) return { needsConfirmation: true };
      setIdentity(activeIdentity);
      await restoreFromCloud(activeIdentity);
      return result;
    },
    [restoreFromCloud],
  );

  const signOut = useCallback(async () => {
    readyRef.current = false;
    await signOutCloud();
    setIdentity(null);
    setStatus('signed_out');
    setLastSyncedAt(null);
    setSyncError(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!identity) return;
    setStatus('syncing');
    setSyncError(null);
    try {
      const result = await pushCloudState(identity, stateRef.current);
      readyRef.current = true;
      setLastSyncedAt(new Date().toISOString());
      if (result.errors.length > 0) {
        setStatus(result.synced > 0 ? 'synced' : 'offline');
        setSyncError(result.errors.join(' · '));
      } else {
        setStatus('synced');
      }
    } catch (error) {
      setStatus('offline');
      setSyncError(messageOf(error));
    }
  }, [identity]);

  // Retry as soon as the phone comes back online.
  useEffect(() => {
    if (!identity) return;
    const onOnline = () => {
      if (status === 'offline' || status === 'error') void syncNow();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [identity, status, syncNow]);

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
      providers: {
        supabase: supabaseConfigured,
        firebase: firebaseConfigured,
        label: cloudProviderLabel,
      },
      native: isNativeApp(),
      email: identity?.email ?? null,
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
      identity,
    ],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountValue {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount must be used inside AccountProvider');
  return account;
}
