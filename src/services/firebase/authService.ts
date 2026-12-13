import {
  GoogleAuthProvider,
  OAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  type UserCredential,
} from 'firebase/auth';

import { auth } from './config';

export function signInWithEmail(email: string, password: string): Promise<UserCredential> {
  return signInWithEmailAndPassword(auth, email, password);
}

export function signUpWithEmail(email: string, password: string): Promise<UserCredential> {
  return createUserWithEmailAndPassword(auth, email, password);
}

export function resetPassword(email: string): Promise<void> {
  return sendPasswordResetEmail(auth, email);
}

export function signInWithGoogleIdToken(idToken: string): Promise<UserCredential> {
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export function signInWithAppleCredential(
  identityToken: string,
  rawNonce: string
): Promise<UserCredential> {
  const provider = new OAuthProvider('apple.com');
  const credential = provider.credential({ idToken: identityToken, rawNonce });
  return signInWithCredential(auth, credential);
}

// Codes d'erreur Firebase Auth (v9+ consolide souvent wrong-password/user-not-found
// sous invalid-credential pour ne pas révéler si l'e-mail existe) -> clé i18n sous
// auth.errors.*. Toute erreur non listée retombe sur "unknown" : jamais le code brut
// affiché à l'utilisateur.
const AUTH_ERROR_KEY_MAP: Record<string, string> = {
  'auth/invalid-email': 'invalidEmail',
  'auth/invalid-credential': 'invalidCredential',
  'auth/wrong-password': 'invalidCredential',
  'auth/user-not-found': 'invalidCredential',
  'auth/email-already-in-use': 'emailInUse',
  'auth/weak-password': 'weakPassword',
  'auth/too-many-requests': 'tooManyRequests',
  'auth/network-request-failed': 'networkError',
};

function isFirebaseAuthError(error: unknown): error is { code: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'string'
  );
}

export function getAuthErrorKey(error: unknown): string {
  const code = isFirebaseAuthError(error) ? error.code : undefined;
  return AUTH_ERROR_KEY_MAP[code ?? ''] ?? 'unknown';
}
