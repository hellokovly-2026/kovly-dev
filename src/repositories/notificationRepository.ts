import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

import { db } from '../services/firebase/config';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  NOTIFICATION_CHANNELS,
  type NotificationSettings,
} from '../types/notifications';

// Un document par appareil, dont l'ID est son jeton : si une autre personne
// se connecte sur ce téléphone, le document passe à son nom, et l'ancien
// compte n'y reçoit plus rien.
export async function savePushDevice(token: string, uid: string, language: string, platform: string): Promise<void> {
  await setDoc(doc(db, 'pushDevices', token), { uid, language, platform, updatedAt: serverTimestamp() });
}

export async function deletePushDevice(token: string): Promise<void> {
  await deleteDoc(doc(db, 'pushDevices', token));
}

const settingsRef = (uid: string) => doc(db, 'users', uid, 'settings', 'notifications');

export async function getNotificationSettings(uid: string): Promise<NotificationSettings> {
  const data = (await getDoc(settingsRef(uid))).data() ?? {};
  const settings = { ...DEFAULT_NOTIFICATION_SETTINGS };
  for (const channel of NOTIFICATION_CHANNELS) settings[channel] = data[channel] !== false;
  return settings;
}

export async function saveNotificationSettings(uid: string, settings: NotificationSettings): Promise<void> {
  await setDoc(settingsRef(uid), settings);
}
