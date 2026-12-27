import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { NOTIFICATION_CHANNELS, type PushStatus } from '../types/notifications';
import i18n from './i18n';

// Seul point de contact avec expo-notifications (variante web :
// notifications.web.ts, qui ne fait rien).

// App ouverte : on affiche quand même la notification, en haut de l'écran.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function toStatus(permission: Notifications.NotificationPermissionsStatus): PushStatus {
  if (permission.granted) return 'granted';
  return permission.canAskAgain ? 'undetermined' : 'denied';
}

export async function getPushStatus(): Promise<PushStatus> {
  return toStatus(await Notifications.getPermissionsAsync());
}

// Android : les canaux doivent exister avant la demande, et portent les
// mêmes noms que les réglages de l'app.
async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all(
    NOTIFICATION_CHANNELS.map((channel) =>
      Notifications.setNotificationChannelAsync(channel, {
        name: i18n.t(`notifications.channels.${channel}.title`),
        importance: Notifications.AndroidImportance.HIGH,
      })
    )
  );
}

export async function requestPush(): Promise<PushStatus> {
  await ensureChannels();
  return toStatus(await Notifications.requestPermissionsAsync());
}

// Adresse d'envoi de cet appareil ; null s'il ne peut pas en recevoir.
export async function getPushToken(): Promise<string | null> {
  if ((await getPushStatus()) !== 'granted') return null;
  await ensureChannels();
  return (await Notifications.getExpoPushTokenAsync()).data;
}

// Contenu de la dernière notification touchée, y compris celle qui a lancé
// l'app ; null s'il n'y en a pas.
export function useTappedNotification(): Record<string, unknown> | null {
  const response = Notifications.useLastNotificationResponse();
  return response ? (response.notification.request.content.data ?? {}) : null;
}

export function clearTappedNotification(): void {
  Notifications.clearLastNotificationResponse();
}
