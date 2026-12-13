import { CalendarPlus, ChefHat, CircleCheckBig, ShoppingCart, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Meal, MealSlot, MealVoteValue } from '../../../types/meal';
import type { Member } from '../../../types/trip';
import { formatDayShort, parseDayKey } from '../utils';
import MealVotes from './MealVotes';
import MemberAvatar from './MemberAvatar';
import PlanMealModal from './PlanMealModal';

// Couleur d'accent unique pour l'identité "repas" (badge type de plat,
// bordure de carte) — la référence utilise un seul ton (teal) pour tous les
// badges de plat plutôt qu'une couleur par catégorie comme les activités.
const MEAL_ACCENT_COLOR = '#2FA69A';
// Même bleu que les activités planifiées, pour rester cohérent dans toute
// l'app : "planifié" = bleu, peu importe le type d'entité.
const PLANNED_BADGE_COLOR = colors.info;

interface MealCardProps {
  tripId: string;
  meal: Meal;
  members: Record<string, Member>;
  currentUid: string;
  isNew: boolean;
  // Nombre d'ingrédients de ce repas déjà cochés "fait" dans Courses vs.
  // total — null tant que le repas n'a aucun ingrédient. Un ingrédient
  // partagé avec un autre repas compte "fait" pour les deux dès qu'il est
  // acheté (l'achat est partagé, pas dupliqué par repas).
  shoppingProgress: { done: number; total: number } | null;
  tripStartDate: Date;
  tripEndDate: Date;
  onPress: (meal: Meal) => void;
  onVote: (mealId: string, value: MealVoteValue) => void;
  onPlan: (mealId: string, slot: MealSlot | null, servings?: number) => Promise<void>;
  onDelete: (mealId: string) => void;
  // Tap sur le badge Courses : ouvre l'onglet Courses au lieu de la fiche
  // repas (le badge vit dans la zone cliquable de toute la carte).
  onOpenShopping: () => void;
}

export default function MealCard({
  tripId,
  meal,
  members,
  currentUid,
  isNew,
  shoppingProgress,
  tripStartDate,
  tripEndDate,
  onPress,
  onVote,
  onPlan,
  onDelete,
  onOpenShopping,
}: MealCardProps) {
  const { t, i18n } = useTranslation();
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const cooks = meal.cooks.map((uid) => members[uid]).filter((member): member is Member => !!member);

  function handleDeletePress() {
    Alert.alert(t('meals.deleteConfirmTitle'), t('meals.deleteConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('meals.deleteButton'), style: 'destructive', onPress: () => onDelete(meal.id) },
    ]);
  }

  return (
    <Tappable
      onPress={() => onPress(meal)}
      style={[styles.card, { borderLeftColor: MEAL_ACCENT_COLOR }]}
      accessibilityRole="button"
      accessibilityLabel={meal.title}
    >
      <View style={styles.headerRow}>
        <Text style={styles.headerLine}>
          <Text style={styles.name}>{meal.title}</Text>
          <Text style={styles.proposedByInline}>
            {' '}
            · {t('activities.proposedBy', { name: meal.proposedByName })}
          </Text>
        </Text>
        {isNew && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>{t('activities.newBadge')}</Text>
          </View>
        )}
      </View>

      <View style={styles.tagsRow}>
        <View style={[styles.courseTag, { backgroundColor: MEAL_ACCENT_COLOR }]}>
          <Text style={styles.courseText}>{t(`meals.courses.${meal.course}`)}</Text>
        </View>
        <View style={styles.servingsTag}>
          <Text style={styles.servingsText}>{t('meals.servingsCount', { count: meal.servings })}</Text>
        </View>
        {meal.slot && (
          <View style={styles.slotTag}>
            <Text style={styles.slotTagText}>
              {formatDayShort(parseDayKey(meal.slot.day), i18n.language)} · {t(`meals.periods.${meal.slot.period}`)}
            </Text>
          </View>
        )}
        {shoppingProgress && shoppingProgress.total > 0 && (
          <Tappable
            onPress={onOpenShopping}
            style={[styles.shoppingTag, shoppingProgress.done === shoppingProgress.total && styles.shoppingTagDone]}
            accessibilityRole="button"
            accessibilityLabel={t('shopping.coursesTab')}
          >
            {shoppingProgress.done === shoppingProgress.total ? (
              <CircleCheckBig size={12} color={colors.primary} />
            ) : (
              <ShoppingCart size={12} color={colors.textSecondary} />
            )}
            <Text
              style={[
                styles.shoppingTagText,
                shoppingProgress.done === shoppingProgress.total && styles.shoppingTagTextDone,
              ]}
            >
              {shoppingProgress.done === shoppingProgress.total
                ? t('meals.shoppingDoneBadge')
                : t('meals.shoppingProgressBadge', { done: shoppingProgress.done, total: shoppingProgress.total })}
            </Text>
          </Tappable>
        )}
      </View>

      {cooks.length > 0 && (
        <View style={styles.cookRow}>
          <ChefHat size={13} color={colors.textSecondary} />
          <View style={styles.cookAvatars}>
            {cooks.map((member, index) => (
              <MemberAvatar key={member.uid} member={member} size={16} overlap={index > 0} />
            ))}
          </View>
          <Text style={styles.cookText}>{cooks.map((member) => member.displayName).join(', ')}</Text>
        </View>
      )}

      <Text style={styles.ingredientsCount}>{t('meals.ingredientsCount', { count: meal.ingredients.length })}</Text>

      <View style={styles.footerRow}>
        <MealVotes tripId={tripId} meal={meal} members={members} currentUid={currentUid} onVote={onVote} />

        <View style={styles.footerActions}>
          <Tappable onPress={() => setIsPlanModalOpen(true)} style={styles.planButton} accessibilityRole="button">
            <CalendarPlus size={14} color={colors.textPrimary} />
            <Text style={styles.planButtonText}>
              {meal.slot ? t('activities.replanButton') : t('activities.planButton')}
            </Text>
          </Tappable>
          <Tappable
            onPress={handleDeletePress}
            style={styles.deleteButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('meals.deleteButton')}
          >
            <Trash2 size={16} color={colors.danger} />
          </Tappable>
        </View>
      </View>

      <PlanMealModal
        meal={isPlanModalOpen ? meal : null}
        tripStartDate={tripStartDate}
        tripEndDate={tripEndDate}
        members={Object.values(members)}
        onClose={() => setIsPlanModalOpen(false)}
        onSubmit={(slot, servings) => onPlan(meal.id, slot, servings)}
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
  courseTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  courseText: { ...typography.caption, color: colors.surface, fontWeight: '600' },
  servingsTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  servingsText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  slotTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: `${PLANNED_BADGE_COLOR}1A`,
  },
  slotTagText: { ...typography.caption, color: PLANNED_BADGE_COLOR, fontWeight: '700' },
  shoppingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shoppingTagDone: { borderColor: colors.primary, backgroundColor: `${colors.primary}1A` },
  shoppingTagText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  shoppingTagTextDone: { color: colors.primary },
  cookRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  cookAvatars: { flexDirection: 'row', alignItems: 'center' },
  cookText: { ...typography.caption, color: colors.textSecondary },
  ingredientsCount: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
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
