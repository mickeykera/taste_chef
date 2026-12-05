import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import {
  fetchFirebaseState,
  firebaseConfigured,
  getFirebaseIdentity,
  isMissingFirebaseUser,
  pushFirebaseState,
  signInFirebase,
  signOutFirebase,
  signUpFirebase,
} from './firebaseCloud';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Cloud sync is optional; offline builds and local development still work. */
export const supabaseConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('your-project'),
);

export const cloudConfigured = supabaseConfigured || firebaseConfigured;

const providerNames = [
  supabaseConfigured ? 'Supabase' : '',
  firebaseConfigured ? 'Firebase' : '',
].filter(Boolean);

export const cloudProviderLabel = providerNames.length > 0 ? providerNames.join(' + ') : 'Local only';

let client: SupabaseClient | null = null;

export function getCloudClient(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'tastechef.cloud.session',
      },
    });
  }
  return client;
}

export interface CloudIdentity {
  /** Stable id used by the UI. Supabase is preferred when both are active. */
  userId: string;
  email: string | null;
  supabaseUserId: string | null;
  firebaseUserId: string | null;
}

async function getSupabaseSession(): Promise<Session | null> {
  const supabase = getCloudClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session;
}

function identityFromSession(
  session: Session,
  firebaseUserId: string | null,
): CloudIdentity {
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    supabaseUserId: session.user.id,
    firebaseUserId,
  };
}

/**
 * Returns the signed-in identity for every configured backend. Supabase is the
 * primary account when present; Firebase is mirrored under its own uid.
 */
export async function getCloudIdentity(): Promise<CloudIdentity | null> {
  const [session, firebaseIdentity] = await Promise.all([
    getSupabaseSession(),
    firebaseConfigured ? getFirebaseIdentity() : Promise.resolve(null),
  ]);

  if (session) {
    if (
      firebaseIdentity &&
      firebaseIdentity.email &&
      session.user.email &&
      firebaseIdentity.email.toLowerCase() !== session.user.email.toLowerCase()
    ) {
      // Never write one account's snapshot into another account's Firestore doc.
      await signOutFirebase();
      return identityFromSession(session, null);
    }
    return identityFromSession(session, firebaseIdentity?.userId ?? null);
  }

  if (firebaseIdentity) {
    return {
      userId: firebaseIdentity.userId,
      email: firebaseIdentity.email,
      supabaseUserId: null,
      firebaseUserId: firebaseIdentity.userId,
    };
  }

  return null;
}

export interface AuthResult {
  error?: string;
  needsConfirmation?: boolean;
  warning?: string;
}

function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'That email and password do not match an account.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with that email already exists. Try signing in.';
  }
  if (lower.includes('password should be')) {
    return 'Use a password with at least 6 characters.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email first, then sign in.';
  }
  if (lower.includes('fetch') || lower.includes('network')) {
    return 'Could not reach the cloud. Check your connection and try again.';
  }
  return message;
}

function friendlyFirebaseError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  if (code === 'auth/email-already-in-use') {
    return 'A Firebase account with that email already exists.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Firebase rejected that email and password.';
  }
  if (code === 'auth/weak-password') {
    return 'Use a password with at least 6 characters.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Could not reach Firebase. Check your connection and try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Firebase rejected the request.';
}

interface MirrorResult {
  ok: boolean;
  missing: boolean;
  message?: string;
}

async function mirrorFirebaseSignIn(email: string, password: string): Promise<MirrorResult> {
  if (!firebaseConfigured) return { ok: true, missing: false };
  try {
    await signInFirebase(email, password);
    return { ok: true, missing: false };
  } catch (error) {
    return {
      ok: false,
      missing: isMissingFirebaseUser(error),
      message: friendlyFirebaseError(error),
    };
  }
}

async function mirrorFirebaseSignUp(email: string, password: string): Promise<MirrorResult> {
  if (!firebaseConfigured) return { ok: true, missing: false };
  try {
    await signUpFirebase(email, password);
    return { ok: true, missing: false };
  } catch (error) {
    // An account may already exist in Firebase (for example an older
    // Supabase-only account). Sign in with the same credentials instead.
    if (isMissingFirebaseUser(error) || friendlyFirebaseError(error).includes('already exists')) {
      return mirrorFirebaseSignIn(email, password);
    }
    return { ok: false, missing: false, message: friendlyFirebaseError(error) };
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  if (supabaseConfigured) {
    const supabase = getCloudClient();
    if (!supabase) return { error: 'Cloud sync is not configured in this build.' };

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: friendlyAuthError(error.message) };
    if (!data.session) return { error: 'Could not start a session. Try again.' };

    // Firebase is a mirror. If the Supabase account is older than the
    // Firebase project, create the matching Firebase user with the same
    // credentials so both databases stay in sync.
    const mirror = await mirrorFirebaseSignIn(email, password);
    if (mirror.ok) return {};
    if (mirror.missing) {
      const created = await mirrorFirebaseSignUp(email, password);
      if (created.ok) return {};
      return { warning: created.message ?? 'Firebase mirror unavailable.' };
    }
    return { warning: mirror.message ?? 'Firebase mirror unavailable.' };
  }

  if (firebaseConfigured) {
    try {
      await signInFirebase(email, password);
      return {};
    } catch (error) {
      return { error: friendlyFirebaseError(error) };
    }
  }

  return { error: 'Cloud sync is not configured in this build.' };
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthResult> {
  if (supabaseConfigured) {
    const supabase = getCloudClient();
    if (!supabase) return { error: 'Cloud sync is not configured in this build.' };

    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { error: friendlyAuthError(error.message) };
    if (!data.session) {
      // Supabase is waiting for email confirmation. Do not leave a Firebase
      // session active without a matching Supabase identity.
      await signOutFirebase();
      return { needsConfirmation: true };
    }

    const mirror = await mirrorFirebaseSignUp(email, password);
    return mirror.ok ? {} : { warning: mirror.message ?? 'Firebase mirror unavailable.' };
  }

  if (firebaseConfigured) {
    try {
      await signUpFirebase(email, password);
      return {};
    } catch (error) {
      return { error: friendlyFirebaseError(error) };
    }
  }

  return { error: 'Cloud sync is not configured in this build.' };
}

export async function signOutCloud(): Promise<void> {
  await Promise.allSettled([
    (async () => {
      const supabase = getCloudClient();
      if (!supabase) return;
      try {
        await supabase.auth.signOut();
      } catch {
        // Offline sign-out still clears the local session.
      }
    })(),
    signOutFirebase(),
  ]);
}

export interface CloudStateRecord {
  source: 'supabase' | 'firebase';
  state: unknown;
  updatedAt: string | null;
}

export interface FetchCloudStatesResult {
  states: CloudStateRecord[];
  errors: string[];
}

export async function fetchCloudStates(
  identity: CloudIdentity,
): Promise<FetchCloudStatesResult> {
  const states: CloudStateRecord[] = [];
  const errors: string[] = [];

  if (identity.supabaseUserId) {
    const supabase = getCloudClient();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('mobile_states')
          .select('state, updated_at')
          .eq('user_id', identity.supabaseUserId)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') throw new Error(error.message);
        if (data) {
          const row = data as { state?: unknown; updated_at?: string | null };
          states.push({
            source: 'supabase',
            state: row.state ?? null,
            updatedAt: row.updated_at ?? null,
          });
        }
      } catch (error) {
        errors.push(`Supabase: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  if (identity.firebaseUserId) {
    try {
      const remote = await fetchFirebaseState(identity.firebaseUserId);
      if (remote) {
        states.push({
          source: 'firebase',
          state: remote.state,
          updatedAt: remote.updatedAt,
        });
      }
    } catch (error) {
      errors.push(`Firebase: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Merge oldest first so the newest snapshot wins in the account layer.
  states.sort(
    (a, b) =>
      (a.updatedAt ? Date.parse(a.updatedAt) : 0) - (b.updatedAt ? Date.parse(b.updatedAt) : 0),
  );

  return { states, errors };
}

export interface PushCloudStateResult {
  errors: string[];
  synced: number;
}

export async function pushCloudState(
  identity: CloudIdentity,
  state: unknown,
): Promise<PushCloudStateResult> {
  const errors: string[] = [];
  let synced = 0;

  if (identity.supabaseUserId) {
    const supabase = getCloudClient();
    if (supabase) {
      try {
        const { error } = await supabase.from('mobile_states').upsert(
          {
            user_id: identity.supabaseUserId,
            state,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' },
        );
        if (error) throw new Error(error.message);
        synced += 1;
      } catch (error) {
        errors.push(`Supabase: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  if (identity.firebaseUserId) {
    try {
      await pushFirebaseState(identity.firebaseUserId, state);
      synced += 1;
    } catch (error) {
      errors.push(`Firebase: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { errors, synced };
}
