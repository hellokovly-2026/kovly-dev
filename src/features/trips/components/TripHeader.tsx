import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronDown, ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import type { TipId } from '../../help/tips';
import TripTipButton from '../../help/TripTipButton';
import type { AppStackParamList } from '../../../navigation/types';
import { colors, spacing, TOUCH_TARGET, typography } from '../../../theme';
import { useCurrentTrip } from '../TripContext';
import { formatDateRange } from '../utils';
import TripLodgingLink from './TripLodgingLink';
import TripMembersRow from './TripMembersRow';
import TripProfileButton from './TripProfileButton';

interface TripHeaderProps {
  tripId: string;
  // Nom de l'onglet : n'est plus affiché (la barre d'onglets le montre
  // déjà), mais reste annoncé aux lecteurs d'écran.
  sectionTitle: string;
  // Astuce de la page, ouverte par le "?" (et d'elle-même à la 1re visite).
  tip?: TipId;
}

// En-tête commun aux onglets d'un voyage (revue UX 2026-12-13, point 4) :
// on voit toujours dans quel voyage on est (nom + dates), là où l'ancien
// en-tête ne répétait que le nom de l'onglet.
export default function TripHeader({ tripId, sectionTitle, tip }: TripHeaderProps) {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const trip = useCurrentTrip();

  return (
    <View>
      <View style={styles.header}>
        <Tappable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </Tappable>
        {/* Toucher le nom ouvre la fiche du voyage (nom, dates, repas…). */}
        <Tappable
          onPress={() => navigation.navigate('EditTrip', { tripId })}
          disabled={!trip}
          style={styles.titleBlock}
          accessibilityRole="button"
          accessibilityLabel={trip ? `${sectionTitle}, ${trip.name}` : sectionTitle}
          accessibilityHint={t('editTrip.open')}
        >
          <View style={styles.nameRow}>
            {/* 2 lignes plutôt qu'un titre tronqué (tests par agents, U-16). */}
            <Text style={styles.tripName} numberOfLines={2}>
              {trip?.name ?? ' '}
            </Text>
            {trip && <ChevronDown size={16} color={colors.textSecondary} />}
          </View>
          <Text style={styles.dates} numberOfLines={1}>
            {trip ? formatDateRange(trip.startDate, trip.endDate, i18n.language) : ' '}
          </Text>
        </Tappable>
        {tip && <TripTipButton tip={tip} />}
        <TripProfileButton tripId={tripId} />
      </View>
      {/* Qui est inscrit et où l'on dort, visibles depuis chaque onglet. */}
      <View style={styles.infoRow}>
        <TripMembersRow tripId={tripId} />
        <TripLodgingLink tripId={tripId} />
      </View>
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
  // Passe à la ligne si le texte du téléphone est très agrandi.
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  backButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  titleBlock: { flex: 1, alignItems: 'center', minHeight: TOUCH_TARGET, justifyContent: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 2, maxWidth: '100%' },
  tripName: { ...typography.title, color: colors.textPrimary, flexShrink: 1, textAlign: 'center' },
  dates: { ...typography.caption, color: colors.textSecondary },
});
