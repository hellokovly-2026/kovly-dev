import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect } from 'react';

import type { AppStackParamList } from '../../navigation/types';
import { clearTappedNotification, useTappedNotification } from '../../services/notifications';
import { notificationRoutes } from './notificationTarget';
import { syncPushDevice } from './pushDevice';

// Posé sur l'accueil, toujours présent sous les autres écrans quand on est
// connecté : tient l'appareil à jour, et ouvre le bon écran au toucher.
export function useNotifications(uid: string | undefined): void {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'Home'>>();
  const tapped = useTappedNotification();

  useEffect(() => {
    if (uid) void syncPushDevice(uid);
  }, [uid]);

  useEffect(() => {
    if (!uid || !tapped) return;
    clearTappedNotification();
    const routes = notificationRoutes(tapped);
    if (routes.length === 0) return;
    // On remplace ce qui est ouvert au-dessus de l'accueil. Un formulaire
    // modifié demande d'abord s'il faut l'enregistrer (useUnsavedChangesGuard).
    const { key, name } = navigation.getState().routes[0];
    navigation.reset({ index: routes.length, routes: [{ key, name }, ...routes] });
  }, [uid, tapped, navigation]);
}
