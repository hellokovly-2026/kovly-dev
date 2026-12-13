import * as Google from 'expo-auth-session/providers/google';
import { useEffect, useState } from 'react';

import { signInWithGoogleIdToken } from '../../../services/firebase/authService';

interface UseGoogleSignInResult {
  isReady: boolean;
  isLoading: boolean;
  error: unknown;
  promptAsync: () => void;
}

// Nécessite EXPO_PUBLIC_GOOGLE_*_CLIENT_ID dans .env (voir .env.example) —
// client IDs OAuth créés automatiquement par Firebase/Google Cloud quand le
// provider Google est activé dans Firebase Auth.
//
// Important : si la variable correspondant à la plateforme courante est
// `undefined`, expo-auth-session lève une exception SYNCHRONE dès le rendu du
// hook (pas une simple erreur récupérable) — donc tant que .env n'a pas de
// vraies valeurs, on retombe explicitement sur '' pour éviter de crasher tout
// l'écran de connexion ; isConfigured permet de désactiver le bouton en
// attendant la vraie configuration plutôt que de planter au clic.
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '';
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const isConfigured = Boolean(IOS_CLIENT_ID || ANDROID_CLIENT_ID || WEB_CLIENT_ID);

export function useGoogleSignIn(): UseGoogleSignInResult {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    iosClientId: IOS_CLIENT_ID,
    androidClientId: ANDROID_CLIENT_ID,
    webClientId: WEB_CLIENT_ID,
  });
  const [isExchanging, setIsExchanging] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!response) return;

    if (response.type === 'success') {
      const idToken = response.params.id_token;
      if (!idToken) {
        setError(new Error('missing-id-token'));
        return;
      }
      setIsExchanging(true);
      setError(null);
      signInWithGoogleIdToken(idToken)
        .catch(setError)
        .finally(() => setIsExchanging(false));
    } else if (response.type === 'error') {
      setError(response.error);
    }
    // 'cancel' / 'dismiss' : l'utilisateur a fermé la fenêtre lui-même, pas une erreur à afficher.
  }, [response]);

  return {
    isReady: isConfigured && request !== null,
    isLoading: isExchanging,
    error,
    promptAsync: () => {
      void promptAsync();
    },
  };
}
