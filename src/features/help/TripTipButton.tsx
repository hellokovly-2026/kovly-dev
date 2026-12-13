import { useFocusEffect } from '@react-navigation/native';
import { CircleQuestionMark } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import InfoSheet, { StepBadge } from '../../components/InfoSheet';
import Tappable from '../../components/Tappable';
import { getPref, setPref } from '../../services/localPrefs';
import { colors, TOUCH_TARGET } from '../../theme';
import type { TipId } from './tips';

const seenKey = (tip: TipId) => `tipSeen.${tip}`;

// Bouton "?" de l'en-tête d'un onglet : ouvre l'astuce de la page. À la
// première visite de la page sur cet appareil, l'astuce s'ouvre d'elle-même.
export default function TripTipButton({ tip }: { tip: TipId }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getPref(seenKey(tip)).then((seen) => {
        if (active && !seen) setVisible(true);
      });
      return () => {
        active = false;
      };
    }, [tip]),
  );

  const close = () => {
    setVisible(false);
    void setPref(seenKey(tip), '1');
  };

  const steps = t(`help.${tip}.steps`, { returnObjects: true }) as string[];

  return (
    <>
      <Tappable
        onPress={() => setVisible(true)}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={t('help.open')}
      >
        <CircleQuestionMark size={21} color={colors.textSecondary} strokeWidth={1.9} />
      </Tappable>
      <InfoSheet
        visible={visible}
        title={t(`help.${tip}.title`)}
        items={(Array.isArray(steps) ? steps : []).map((text, i) => ({
          key: String(i),
          badge: <StepBadge n={i + 1} />,
          text,
        }))}
        onClose={close}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
});
