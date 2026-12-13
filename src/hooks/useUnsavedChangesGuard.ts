import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useFeedback } from '../components/FeedbackProvider';

interface UnsavedChangesGuardOptions {
  isDirty: boolean;
  // Si fourni, la feuille propose aussi "Enregistrer" ; la fonction gère
  // elle-même la sortie de l'écran en cas de succès (via allowLeave).
  onSave?: () => void | Promise<void>;
}

// Demande avant de quitter un écran qui a des modifications non
// enregistrées — bouton retour, geste de retour iOS ou bouton Android
// (revue UX 2026-12-13, point 17). Ne demande rien si rien n'a changé.
// Appeler allowLeave() juste avant une sortie voulue (après un
// enregistrement réussi) pour ne pas déclencher la question.
export function useUnsavedChangesGuard({ isDirty, onSave }: UnsavedChangesGuardOptions) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { ask } = useFeedback();

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const bypassRef = useRef(false);

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (!isDirtyRef.current || bypassRef.current) return;
        event.preventDefault();
        const canSave = !!onSaveRef.current;
        void ask<'save' | 'discard'>({
          title: t('common.unsavedTitle'),
          message: t('common.unsavedMessage'),
          actions: [
            ...(canSave ? [{ label: t('common.save'), value: 'save' as const }] : []),
            { label: t('common.discard'), value: 'discard', style: 'destructive' },
            { label: t('common.keepEditing'), value: null as never, style: 'cancel' },
          ],
        }).then((choice) => {
          if (choice === 'discard') {
            bypassRef.current = true;
            navigation.dispatch(event.data.action);
          } else if (choice === 'save') {
            void onSaveRef.current?.();
          }
        });
      }),
    [navigation, ask, t]
  );

  const allowLeave = useCallback(() => {
    bypassRef.current = true;
  }, []);

  return { allowLeave };
}
