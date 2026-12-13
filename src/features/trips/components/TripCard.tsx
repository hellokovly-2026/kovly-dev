import { Archive, CalendarDays, RotateCcw, Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Member, Trip } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';
import { formatDateRange } from '../utils';

const MAX_VISIBLE_AVATARS = 5;

interface TripCardProps {
  trip: Trip;
  members: Member[];
  locale: string;
  onOpen: () => void;
  onShare: () => void;
  onToggleArchive: () => void;
}

export default function TripCard({ trip, members, locale, onOpen, onShare, onToggleArchive }: TripCardProps) {
  const { t } = useTranslation();
  const isArchived = trip.status === 'archived';
  const visibleMembers = members.slice(0, MAX_VISIBLE_AVATARS);
  const overflowCount = members.length - visibleMembers.length;

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [styles.card, isArchived && styles.cardArchived, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={trip.name}
    >
      <Text style={styles.name} numberOfLines={1}>
        {trip.name}
      </Text>

      <View style={styles.metaRow}>
        <CalendarDays size={14} color={colors.textSecondary} />
        <Text style={styles.metaText}>{formatDateRange(trip.startDate, trip.endDate, locale)}</Text>
      </View>

      {members.length > 0 && (
        <View style={styles.membersRow}>
          {visibleMembers.map((member, index) => (
            <MemberAvatar key={member.uid} member={member} size={26} overlap={index > 0} />
          ))}
          {overflowCount > 0 && (
            <View style={styles.overflowBadge}>
              <Text style={styles.overflowText}>+{overflowCount}</Text>
            </View>
          )}
          <Text style={styles.membersCount}>{t('home.membersCount', { count: members.length })}</Text>
        </View>
      )}

      <View style={styles.actionsRow}>
        <Tappable
          onPress={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          style={styles.primaryButton}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>{t('home.open')}</Text>
        </Tappable>

        {!isArchived && (
          <Tappable
            onPress={(e) => {
              e.stopPropagation();
              onShare();
            }}
            style={styles.ghostButton}
            accessibilityRole="button"
            accessibilityLabel={t('home.share')}
            hitSlop={6}
          >
            <Share2 size={17} color={colors.textPrimary} />
          </Tappable>
        )}

        <Tappable
          onPress={(e) => {
            e.stopPropagation();
            onToggleArchive();
          }}
          style={styles.ghostButton}
          accessibilityRole="button"
          accessibilityLabel={isArchived ? t('home.unarchive') : t('home.archive')}
          hitSlop={6}
        >
          {isArchived ? (
            <RotateCcw size={17} color={colors.textPrimary} />
          ) : (
            <Archive size={17} color={colors.textPrimary} />
          )}
        </Tappable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardArchived: {
    opacity: 0.72,
  },
  cardPressed: {
    opacity: 0.9,
  },
  name: { ...typography.h2, color: colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metaText: { ...typography.caption, color: colors.textSecondary },
  membersRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  overflowBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginLeft: -10,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  overflowText: { ...typography.caption, color: colors.textPrimary, fontSize: 12 },
  membersCount: { ...typography.caption, color: colors.textSecondary, marginLeft: spacing.sm },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  primaryButton: {
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    paddingVertical: 10,
    paddingHorizontal: spacing.lg,
  },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface },
  ghostButton: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
