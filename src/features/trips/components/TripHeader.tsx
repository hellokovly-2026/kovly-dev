import { useNavigation } from '@react-navigation/native';
import { ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, spacing, TOUCH_TARGET, typography } from '../../../theme';
import { useCurrentTrip } from '../TripContext';
import { formatDateRange } from '../utils';
import TripProfileButton from './TripProfileButton';

interface TripHeaderProps {
  tripId: string;
  // Nom de l'onglet : n'est plus affiché (la barre d'onglets le montre
  // déjà), mais reste annoncé aux lecteurs d'écran.
  sectionTitle: string;
}

// En-tête commun aux onglets d'un voyage (revue UX 2026-12-13, point 4) :
// on voit toujours dans quel voyage on est (nom + dates), là où l'ancien
// en-tête ne répétait que le nom de l'onglet.
export default function TripHeader({ tripId, sectionTitle }: TripHeaderProps) {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation();
  const trip = useCurrentTrip();

  return (
    <View style={styles.header}>
      <Tappable
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft size={22} color={colors.textPrimary} />
      </Tappable>
      <View
        style={styles.titleBlock}
        accessible
        accessibilityRole="header"
        accessibilityLabel={trip ? `${sectionTitle}, ${trip.name}` : sectionTitle}
      >
        <Text style={styles.tripName} numberOfLines={1}>
          {trip?.name ?? ' '}
        </Text>
        <Text style={styles.dates} numberOfLines={1}>
          {trip ? formatDateRange(trip.startDate, trip.endDate, i18n.language) : ' '}
        </Text>
      </View>
      <TripProfileButton tripId={tripId} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    gap: spacing.xs,
  },
  backButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { flex: 1, alignItems: 'center' },
  tripName: { ...typography.title, color: colors.textPrimary },
  dates: { ...typography.caption, color: colors.textSecondary },
});
