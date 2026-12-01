import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Cloud sync is optional; offline builds and local development still work. */
export const cloudConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('your-project'),
);

let client: SupabaseClient | null = null;

export function getCloudClient(): SupabaseClient | null {
  if (!cloudConfigured) return null;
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

export async function getCloudSession(): Promise<Session | null> {
  const supabase = getCloudClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session;
}

export interface AuthResult {
  error?: string;
  needsConfirmation?: boolean;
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

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const supabase = getCloudClient();
  if (!supabase) {
    return { error: 'Cloud sync is not configured in this build.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: friendlyAuthError(error.message) };
  if (!data.session) return { error: 'Could not start a session. Try again.' };
  return {};
}

export async function signUpWithEmail(email: string, password: string): Promise<AuthResult> {
  const supabase = getCloudClient();
  if (!supabase) {
    return { error: 'Cloud sync is not configured in this build.' };
  }

  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: friendlyAuthError(error.message) };
  if (!data.session) return { needsConfirmation: true };
  return {};
}

export async function signOutCloud(): Promise<void> {
  const supabase = getCloudClient();
  if (!supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Offline sign-out still clears the local session.
  }
}

export async function fetchCloudState(userId: string): Promise<unknown | null> {
  const supabase = getCloudClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('mobile_states')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw new Error(error.message);
  }

  return (data as { state?: unknown } | null)?.state ?? null;
}

export async function pushCloudState(userId: string, state: unknown): Promise<void> {
  const supabase = getCloudClient();
  if (!supabase) return;

  const { error } = await supabase.from('mobile_states').upsert(
    {
      user_id: userId,
      state,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );

  if (error) throw new Error(error.message);
}
