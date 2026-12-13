import { CalendarDays, Ellipsis, MapPin } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../../theme';
import type { Member, Trip } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';
import { formatDateRange, getTripTiming, type TripTiming } from '../utils';

const MAX_VISIBLE_AVATARS = 5;

interface TripCardProps {
  trip: Trip;
  members: Member[];
  locale: string;
  onOpen: () => void;
  onMore: () => void;
}

// Revue UX 2026-12-13 (point 7) : la carte entière ouvre le voyage (plus de
// bouton "Ouvrir" redondant), un statut parlant remplace l'information
// implicite des dates, et partager/archiver passent dans "…" pour ne garder
// qu'une action évidente. Le bouton "…" est frère de la zone cliquable, pas
// imbriqué dedans (un bouton dans un bouton est invalide sur le web).
export default function TripCard({ trip, members, locale, onOpen, onMore }: TripCardProps) {
  const { t } = useTranslation();
  const isArchived = trip.status === 'archived';
  const visibleMembers = members.slice(0, MAX_VISIBLE_AVATARS);
  const overflowCount = members.length - visibleMembers.length;
  const timing = getTripTiming(trip.startDate, trip.endDate);
  const destination = trip.destinations.map((d) => d.name).join(' · ');

  return (
    <View style={[styles.card, isArchived && styles.cardArchived]}>
      <Tappable onPress={onOpen} style={styles.content} accessibilityRole="button" accessibilityLabel={trip.name}>
        <View style={styles.titleRow}>
          <Text style={styles.name} numberOfLines={1}>
            {trip.name}
          </Text>
        </View>

        <TimingBadge timing={timing} />

        <View style={styles.metaRow}>
          <CalendarDays size={14} color={colors.textSecondary} />
          <Text style={styles.metaText}>{formatDateRange(trip.startDate, trip.endDate, locale)}</Text>
        </View>

        {!!destination && (
          <View style={styles.metaRow}>
            <MapPin size={14} color={colors.textSecondary} />
            <Text style={styles.metaText} numberOfLines={1}>
              {destination}
            </Text>
          </View>
        )}

        {members.length > 0 && (
          <View style={styles.membersRow}>
            {visibleMembers.map((member, index) => (
              <MemberAvatar key={member.uid} member={member} size={28} overlap={index > 0} />
            ))}
            {overflowCount > 0 && (
              <View style={styles.overflowBadge}>
                <Text style={styles.overflowText}>+{overflowCount}</Text>
              </View>
            )}
            <Text style={styles.membersCount}>{t('home.membersCount', { count: members.length })}</Text>
          </View>
        )}
      </Tappable>

      <Tappable
        onPress={onMore}
        style={styles.moreButton}
        accessibilityRole="button"
        accessibilityLabel={t('home.more', { name: trip.name })}
      >
        <Ellipsis size={20} color={colors.textPrimary} />
      </Tappable>
    </View>
  );
}

function TimingBadge({ timing }: { timing: TripTiming }) {
  const { t } = useTranslation();
  let label: string;
  let tone: 'upcoming' | 'ongoing' | 'past' = 'upcoming';
  switch (timing.kind) {
    case 'tomorrow':
      label = t('home.status.startsTomorrow');
      break;
    case 'days':
      label = t('home.status.startsInDays', { count: timing.count });
      break;
    case 'months':
      label = t('home.status.startsInMonths', { count: timing.count });
      break;
    case 'ongoing':
      label = t('home.status.ongoing');
      tone = 'ongoing';
      break;
    default:
      label = t('home.status.past');
      tone = 'past';
  }
  return (
    <View style={[styles.badge, styles[`badge_${tone}`]]}>
      <Text style={[styles.badgeText, styles[`badgeText_${tone}`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardArchived: { opacity: 0.72 },
  content: { padding: spacing.md, paddingRight: spacing.md + TOUCH_TARGET, gap: 6, borderRadius: radii.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  name: { ...typography.h2, color: colors.textPrimary, flexShrink: 1 },
  badge: { alignSelf: 'flex-start', borderRadius: radii.full, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  badge_upcoming: { backgroundColor: colors.primarySoft },
  badge_ongoing: { backgroundColor: colors.successSoft },
  badge_past: { backgroundColor: colors.surfaceMuted },
  badgeText: { ...typography.label },
  badgeText_upcoming: { color: colors.primaryPressed },
  badgeText_ongoing: { color: colors.success },
  badgeText_past: { color: colors.textSecondary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { ...typography.caption, color: colors.textSecondary, flexShrink: 1 },
  membersRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  overflowBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginLeft: -10,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  overflowText: { ...typography.label, color: colors.textPrimary },
  membersCount: { ...typography.caption, color: colors.textSecondary, marginLeft: spacing.sm },
  moreButton: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
