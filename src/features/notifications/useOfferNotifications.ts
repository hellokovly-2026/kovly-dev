import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useFeedback } from '../../components/FeedbackProvider';
import { getPref, setPref } from '../../services/localPrefs';
import { getPushStatus, requestPush } from '../../services/notifications';
import { syncPushDevice } from './pushDevice';

const OFFERED_KEY = 'notifications.offered';
// iOS n'ouvre pas une fenêtre pendant que la précédente se ferme.
const SHEET_CLOSE_MS = 400;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Propose les notifications une seule fois, avec une phrase d'explication
// avant la question du téléphone : après avoir créé ou rejoint un Moment,
// jamais au lancement. Ensuite, tout se passe dans les réglages.
export function useOfferNotifications(): (uid: string) => Promise<void> {
  const { t } = useTranslation();
  const { ask } = useFeedback();

  return useCallback(
    async (uid: string) => {
      try {
        if ((await getPushStatus()) !== 'undetermined' || (await getPref(OFFERED_KEY))) return;
        const choice = await ask<'yes'>({
          title: t('notifications.offer.title'),
          message: t('notifications.offer.message'),
          actions: [
            { label: t('notifications.offer.accept'), value: 'yes' },
            { label: t('notifications.offer.later'), value: null as never, style: 'cancel' },
          ],
        });
        await setPref(OFFERED_KEY, '1');
        await wait(SHEET_CLOSE_MS);
        if (choice === 'yes' && (await requestPush()) === 'granted') void syncPushDevice(uid);
      } catch (error) {
        // Ne doit jamais bloquer l'entrée dans le Moment.
        console.warn('offerNotifications failed:', error);
      }
    },
    [ask, t]
  );
}
