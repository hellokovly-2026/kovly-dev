import { CalendarPlus, TriangleAlert, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, readableTextOn, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type Activity, type ActivitySlot, type VoteValue } from '../../../types/activity';
import type { Member } from '../../../types/trip';
import { formatDayShort, formatTimeOfDay, parseDayKey } from '../utils';
import ActivityVotes from './ActivityVotes';
import PlanActivityModal from './PlanActivityModal';

// Bleu réutilisé de la palette existante (catégorie "loisirs" /
// MEMBER_COLORS) pour le badge de créneau planifié — pas une nouvelle
// couleur ad hoc.
const PLANNED_BADGE_COLOR = colors.info;

interface ActivityCardProps {
  tripId: string;
  activity: Activity;
  members: Record<string, Member>;
  currentUid: string;
  isNew: boolean;
  // Noms des autres activités planifiées du voyage qui chevauchent celle-ci
  // (même jour, horaires qui se recoupent) — voir findConflicts dans
  // utils.ts. Vide/absent = pas de conflit.
  conflictingActivityNames?: string[];
  tripStartDate: Date;
  tripEndDate: Date;
  onPress: (activity: Activity) => void;
  onVote: (activityId: string, value: VoteValue) => void;
  onPlan: (activityId: string, slot: ActivitySlot | null) => Promise<void>;
  onDelete: (activityId: string) => void;
}

export default function ActivityCard({
  tripId,
  activity,
  members,
  currentUid,
  isNew,
  conflictingActivityNames = [],
  tripStartDate,
  tripEndDate,
  onPress,
  onVote,
  onPlan,
  onDelete,
}: ActivityCardProps) {
  const { t, i18n } = useTranslation();
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const category = ACTIVITY_CATEGORIES.find((c) => c.id === activity.category) ?? ACTIVITY_CATEGORIES[0];

  function handleDeletePress() {
    Alert.alert(t('activities.deleteConfirmTitle'), t('activities.deleteConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('activities.deleteButton'), style: 'destructive', onPress: () => onDelete(activity.id) },
    ]);
  }

  return (
    <Tappable
      onPress={() => onPress(activity)}
      style={[styles.card, { borderLeftColor: category.color }]}
      accessibilityRole="button"
      accessibilityLabel={activity.name}
    >
      <View style={styles.headerRow}>
        <Text style={styles.headerLine}>
          <Text style={styles.name}>{activity.name}</Text>
          <Text style={styles.proposedByInline}>
            {' '}
            · {t('activities.proposedBy', { name: activity.proposedByName })}
          </Text>
        </Text>
        {isNew && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>{t('activities.newBadge')}</Text>
          </View>
        )}
      </View>

      <View style={styles.tagsRow}>
        <View style={[styles.categoryTag, { backgroundColor: category.color }]}>
          <Text style={[styles.categoryText, { color: readableTextOn(category.color) }]}>{t(`activities.categories.${category.id}`)}</Text>
        </View>
        {activity.moment !== 'any' && (
          <View style={styles.momentTag}>
            <Text style={styles.momentText}>{t(`activities.moments.${activity.moment}`)}</Text>
          </View>
        )}
        {activity.slot && (
          <View style={styles.slotTag}>
            <Text style={styles.slotTagText}>
              {formatDayShort(parseDayKey(activity.slot.day), i18n.language)} ·{' '}
              {formatTimeOfDay(activity.slot.startMinutes, i18n.language)}
            </Text>
          </View>
        )}
        {conflictingActivityNames.length > 0 && (
          <View style={styles.conflictTag}>
            <TriangleAlert size={12} color={colors.danger} />
            <Text style={styles.conflictTagText}>
              {t('activities.conflictBadge', { names: conflictingActivityNames.join(', ') })}
            </Text>
          </View>
        )}
      </View>

      {!!activity.description && <Text style={styles.description}>{activity.description}</Text>}

      <View style={styles.footerRow}>
        <ActivityVotes tripId={tripId} activity={activity} members={members} currentUid={currentUid} onVote={onVote} />

        <View style={styles.footerActions}>
          <Tappable
            onPress={() => setIsPlanModalOpen(true)}
            style={styles.planButton}
            accessibilityRole="button"
          >
            <CalendarPlus size={14} color={colors.textPrimary} />
            <Text style={styles.planButtonText}>
              {activity.slot ? t('activities.replanButton') : t('activities.planButton')}
            </Text>
          </Tappable>
          <Tappable
            onPress={handleDeletePress}
            style={styles.deleteButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('activities.deleteButton')}
          >
            <Trash2 size={16} color={colors.danger} />
          </Tappable>
        </View>
      </View>

      <PlanActivityModal
        activity={isPlanModalOpen ? activity : null}
        tripStartDate={tripStartDate}
        tripEndDate={tripEndDate}
        onClose={() => setIsPlanModalOpen(false)}
        onSubmit={(slot) => onPlan(activity.id, slot)}
      />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderLeftWidth: 4,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  headerLine: { flex: 1, flexShrink: 1 },
  name: { ...typography.h2, color: colors.textPrimary },
  proposedByInline: { ...typography.caption, color: colors.textSecondary },
  newBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
  newBadgeText: { ...typography.caption, color: colors.surface, fontSize: 12, fontWeight: '700' },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  categoryTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  categoryText: { ...typography.caption, color: colors.surface, fontWeight: '600' },
  momentTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  momentText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  slotTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: `${PLANNED_BADGE_COLOR}1A`,
  },
  slotTagText: { ...typography.caption, color: PLANNED_BADGE_COLOR, fontWeight: '700' },
  conflictTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: `${colors.danger}1A`,
  },
  conflictTagText: { ...typography.caption, color: colors.danger, fontWeight: '700' },
  description: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  planButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  planButtonText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  deleteButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
