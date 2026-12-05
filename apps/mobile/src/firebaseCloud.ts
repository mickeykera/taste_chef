import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

/**
 * Optional Firebase database mirror.
 *
 * The mobile app already uses Supabase for auth and the primary cloud snapshot.
 * Firebase is an additional database target: when a Firebase project is
 * configured, the same snapshot is written to Firestore under the signed-in
 * Firebase user. This keeps the app usable with either provider and lets a
 * deployment use both without changing the rest of the app.
 */
const FIREBASE_CONFIG = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim(),
  messagingSenderId: (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim(),
};

export const firebaseConfigured = Boolean(
  FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.projectId &&
    FIREBASE_CONFIG.appId &&
    !FIREBASE_CONFIG.projectId.includes('your-project'),
);

interface FirebaseRuntime {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let runtime: Promise<FirebaseRuntime> | null = null;

async function getRuntime(): Promise<FirebaseRuntime | null> {
  if (!firebaseConfigured) return null;
  if (!runtime) {
    runtime = (async () => {
      const { getApps, initializeApp } = await import('firebase/app');
      const { browserLocalPersistence, getAuth, setPersistence } = await import('firebase/auth');
      const { getFirestore } = await import('firebase/firestore');

      const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
      const auth = getAuth(app);
      try {
        await setPersistence(auth, browserLocalPersistence);
      } catch {
        // Some WebViews block IndexedDB; Firebase falls back to its default
        // in-memory persistence and the app still works for this session.
      }
      return { app, auth, db: getFirestore(app) };
    })();
  }
  return runtime;
}

export interface FirebaseIdentity {
  userId: string;
  email: string | null;
}

function identityOf(user: User): FirebaseIdentity {
  return { userId: user.uid, email: user.email };
}

export async function getFirebaseIdentity(): Promise<FirebaseIdentity | null> {
  const firebase = await getRuntime();
  if (!firebase) return null;

  return new Promise((resolve) => {
    const unsubscribe = firebase.auth.onAuthStateChanged(
      (user) => {
        unsubscribe();
        resolve(user ? identityOf(user) : null);
      },
      () => {
        unsubscribe();
        resolve(null);
      },
    );
  });
}

export async function signUpFirebase(
  email: string,
  password: string,
): Promise<FirebaseIdentity | null> {
  const firebase = await getRuntime();
  if (!firebase) return null;
  const { createUserWithEmailAndPassword } = await import('firebase/auth');
  const credential = await createUserWithEmailAndPassword(firebase.auth, email, password);
  return identityOf(credential.user);
}

export async function signInFirebase(
  email: string,
  password: string,
): Promise<FirebaseIdentity | null> {
  const firebase = await getRuntime();
  if (!firebase) return null;
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  const credential = await signInWithEmailAndPassword(firebase.auth, email, password);
  return identityOf(credential.user);
}

export async function signOutFirebase(): Promise<void> {
  const firebase = await getRuntime();
  if (!firebase) return;
  const { signOut } = await import('firebase/auth');
  try {
    await signOut(firebase.auth);
  } catch {
    // Signing out locally must not block the Supabase sign-out.
  }
}

export interface FirebaseState {
  state: unknown;
  updatedAt: string | null;
}

const STATE_COLLECTION = 'mobile_states';

export async function fetchFirebaseState(userId: string): Promise<FirebaseState | null> {
  const firebase = await getRuntime();
  if (!firebase) return null;
  const { doc, getDoc } = await import('firebase/firestore');
  const snapshot = await getDoc(doc(firebase.db, STATE_COLLECTION, userId));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as { state?: unknown; updated_at?: unknown };
  return {
    state: data.state ?? null,
    updatedAt: typeof data.updated_at === 'string' ? data.updated_at : null,
  };
}

export async function pushFirebaseState(userId: string, state: unknown): Promise<void> {
  const firebase = await getRuntime();
  if (!firebase) return;
  const { doc, setDoc } = await import('firebase/firestore');

  // Firestore rejects `undefined`; the local snapshot is JSON, so round-trip it
  // to keep both backends storing exactly the same document.
  const safeState = JSON.parse(JSON.stringify(state)) as unknown;
  await setDoc(
    doc(firebase.db, STATE_COLLECTION, userId),
    {
      state: safeState,
      updated_at: new Date().toISOString(),
    },
    { merge: true },
  );
}

export function isMissingFirebaseUser(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  return (
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-credential' ||
    code === 'auth/invalid-login-credentials'
  );
}
