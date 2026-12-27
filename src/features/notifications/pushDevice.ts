import { Platform } from 'react-native';

import { deletePushDevice, savePushDevice } from '../../repositories/notificationRepository';
import { signOut } from '../../services/firebase/config';
import i18n from '../../services/i18n';
import { getPushToken } from '../../services/notifications';

const SIGN_OUT_WAIT_MS = 3000;

// À chaque ouverture : l'adresse d'envoi et la langue peuvent changer. Un
// échec (hors ligne, Expo Go) est sans gravité, on réessaie à la suivante.
export async function syncPushDevice(uid: string): Promise<void> {
  try {
    const token = await getPushToken();
    if (token) await savePushDevice(token, uid, i18n.language, Platform.OS);
  } catch (error) {
    console.warn('syncPushDevice failed:', error);
  }
}

// Ce téléphone ne reçoit plus rien pour ce compte. Hors ligne, on n'empêche
// pas de se déconnecter.
export async function signOutFromDevice(): Promise<void> {
  const forget = getPushToken()
    .then((token) => (token ? deletePushDevice(token) : undefined))
    .catch(() => undefined);
  await Promise.race([forget, new Promise((resolve) => setTimeout(resolve, SIGN_OUT_WAIT_MS))]);
  await signOut();
}
