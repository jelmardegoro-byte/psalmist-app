import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import type { User } from '@/models/worship';

const VERCEL_AUTH_DOMAIN = 'psalmist-app.vercel.app';
const configuredAuthDomain = String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '');
const authDomain =
  typeof window !== 'undefined' && window.location.hostname === VERCEL_AUTH_DOMAIN
    ? VERCEL_AUTH_DOMAIN
    : configuredAuthDomain;

const firebaseConfig = {
  apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY ?? ''),
  authDomain,
  projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID ?? ''),
  storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? ''),
  messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? ''),
  appId: String(import.meta.env.VITE_FIREBASE_APP_ID ?? ''),
};

export const isFirebaseConfigured = Object.values(firebaseConfig).every(Boolean);

export const firebaseApp = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : null;

const SUPER_USER_EMAILS = new Set(
  String(import.meta.env.VITE_SUPER_USER_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export function isBootstrapSuperUserEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return SUPER_USER_EMAILS.has(email.trim().toLowerCase());
}

export function mapFirebaseUser(firebaseUser: FirebaseUser): User {
  const email = firebaseUser.email || '';
  const isSu = isBootstrapSuperUserEmail(email);
  return {
    id: firebaseUser.uid,
    name: firebaseUser.displayName || email || 'Worship Team Member',
    email,
    role: isSu ? 'su' : 'member',
    status: isSu ? 'active' : 'pending',
    subscriptionPlan: isSu ? 'pro' : 'free',
    subscriptionStatus: isSu ? 'active' : 'none',
    ...(firebaseUser.photoURL ? { photoURL: firebaseUser.photoURL } : {}),
  };
}

const REDIRECT_FALLBACK_CODES = new Set([
  'auth/operation-not-supported-in-this-environment',
  'auth/popup-blocked',
]);

function prefersRedirectSignIn(): boolean {
  if (typeof navigator === 'undefined') return false;
  const isMobileUserAgent = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isTouchIPad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isMobileUserAgent || isTouchIPad;
}

export async function signInWithGoogle(): Promise<User | null> {
  if (!firebaseAuth) {
    throw new Error(
      'Firebase is not configured. Add the Firebase web app values to your .env file.',
    );
  }

  const provider = new GoogleAuthProvider();
  if (prefersRedirectSignIn()) {
    await signInWithRedirect(firebaseAuth, provider);
    return null;
  }

  try {
    const result = await signInWithPopup(firebaseAuth, provider);
    return mapFirebaseUser(result.user);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code && REDIRECT_FALLBACK_CODES.has(code)) {
      await signInWithRedirect(firebaseAuth, provider);
      return null;
    }
    throw error;
  }
}

export async function completeGoogleRedirectSignIn(): Promise<User | null> {
  if (!firebaseAuth) return null;
  const result = await getRedirectResult(firebaseAuth);
  return result?.user ? mapFirebaseUser(result.user) : null;
}

export function formatFirebaseAuthError(error: unknown): string {
  if (!isFirebaseConfigured) {
    return 'Add the Firebase web app settings to .env and enable Google sign-in in Firebase.';
  }

  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${window.location.hostname}" is not authorized in Firebase Authentication → Settings → Authorized domains.`;
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled in Firebase Console → Authentication → Sign-in method.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error during Google sign-in. Check your connection and try again.';
    case 'auth/invalid-api-key':
      return 'Invalid Firebase API key. Check VITE_FIREBASE_API_KEY in .env.';
    default:
      return code
        ? `Google sign-in failed (${code}). Check Firebase settings and try again.`
        : 'Google sign-in could not be completed. Check your Firebase settings and try again.';
  }
}

export async function signOutFromFirebase(): Promise<void> {
  if (firebaseAuth) await signOut(firebaseAuth);
}

export function subscribeToFirebaseUser(
  onUser: (user: User | null) => void,
  onError: () => void,
): () => void {
  if (!firebaseAuth) {
    onUser(null);
    return () => undefined;
  }

  return onAuthStateChanged(
    firebaseAuth,
    (firebaseUser) => onUser(firebaseUser ? mapFirebaseUser(firebaseUser) : null),
    onError,
  );
}
