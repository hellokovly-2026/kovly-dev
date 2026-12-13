import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useCallback, useState } from 'react';

import { signInWithAppleCredential } from '../../../services/firebase/authService';

interface UseAppleSignInResult {
  isLoading: boolean;
  error: unknown;
  signIn: () => void;
}

function isUserCancelledError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ERR_REQUEST_CANCELED'
  );
}

export function useAppleSignIn(): UseAppleSignInResult {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const signIn = useCallback(() => {
    void (async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Nonce aléatoire haché (recommandation Apple/Firebase) : la valeur brute est
        // renvoyée à Firebase pour vérifier que le jeton d'identité n'a pas été rejoué.
        const rawNonce = Crypto.randomUUID();
        const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);

        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
          nonce: hashedNonce,
        });

        if (!credential.identityToken) {
          throw new Error('missing-identity-token');
        }
        await signInWithAppleCredential(credential.identityToken, rawNonce);
      } catch (e) {
        if (!isUserCancelledError(e)) {
          setError(e);
        }
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  return { isLoading, error, signIn };
}
