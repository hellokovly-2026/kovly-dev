import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, House } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import Tappable from '../../../components/Tappable';
import type { AppStackParamList } from '../../../navigation/types';
import { colors, spacing, TOUCH_TARGET, typography } from '../../../theme';
import { isLodgingEmpty } from '../lodging';
import { useTripLodging } from '../TripContext';

// « Logement » à côté des participants (maquette A validée le 2027-01-01) :
// l'adresse et le code se retrouvent en un geste depuis les quatre onglets.
export default function TripLodgingLink({ tripId }: { tripId: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { status, lodging } = useTripLodging();

  if (status === 'loading') return null;
  const isMissing = status === 'ready' && isLodgingEmpty(lodging);

  function open() {
    if (isMissing) navigation.navigate('EditLodging', { tripId, openAfterSave: true });
    else navigation.navigate('Lodging', { tripId });
  }

  return (
    <Tappable onPress={open} style={styles.link} accessibilityRole="button">
      <House size={16} color={colors.textSecondary} />
      <Text style={styles.text} numberOfLines={1}>
        {isMissing ? t('lodging.add') : t('lodging.title')}
      </Text>
      {!isMissing && <ChevronRight size={14} color={colors.textSecondary} />}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
  },
  text: { ...typography.caption, color: colors.textSecondary },
});
