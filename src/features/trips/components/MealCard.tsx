import * as WebBrowser from 'expo-web-browser';
import { CalendarDays, CalendarPlus, ChevronRight, CircleCheckBig, Link2, MessageCircle, ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_COURSE_COLORS, type Meal, type MealSlot, type MealVoteValue } from '../../../types/meal';
import type { Member } from '../../../types/trip';
import type { TripMealBounds } from '../presence';
import { formatDayShort, parseDayKey } from '../utils';
import MealVotes from './MealVotes';
import MemberAvatar from './MemberAvatar';
import PlanMealModal from './PlanMealModal';
import { normalizeRecipeUrl } from './RecipeLinkSection';
import RecipePhotoLink from './RecipePhotoLink';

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
  // Dates et premier/dernier repas du voyage.
  trip: TripMealBounds;
  onPress: (meal: Meal) => void;
  onVote: (mealId: string, value: MealVoteValue) => void;
  onPlan: (mealId: string, slot: MealSlot | null, servings?: number) => Promise<void>;
  // Tap sur le badge Courses : ouvre l'onglet Courses au lieu de la fiche
  // repas (le badge vit dans la zone cliquable de toute la carte).
  onOpenShopping: () => void;
  // null tant que les commentaires n'ont pas pu être lus : pas de lien.
  commentCount: number | null;
  onOpenComments: (meal: Meal) => void;
}

export default function MealCard({
  tripId,
  meal,
  members,
  currentUid,
  isNew,
  shoppingProgress,
  trip,
  onPress,
  onVote,
  onPlan,
  onOpenShopping,
  commentCount,
  onOpenComments,
}: MealCardProps) {
  const { t, i18n } = useTranslation();
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const cooks = meal.cooks.map((uid) => members[uid]).filter((member): member is Member => !!member);
  const courseColor = MEAL_COURSE_COLORS[meal.course];
  const shoppingDone = !!shoppingProgress && shoppingProgress.total > 0 && shoppingProgress.done === shoppingProgress.total;

  async function openRecipe() {
    if (!meal.recipeUrl) return;
    const target = normalizeRecipeUrl(meal.recipeUrl);
    if (Platform.OS === 'web') {
      await Linking.openURL(target);
      return;
    }
    await WebBrowser.openBrowserAsync(target);
  }

  // Disposition reprise de la carte repas de vacances-copains : moment,
  // type de plat et courses en haut ; nom en grand ; jour, cuisinier·e·s,
  // couverts et recette ; votes et ingrédients en pied de carte. Pas de
  // suppression ici : elle se fait depuis la fiche du repas.
  return (
    <Tappable onPress={() => onPress(meal)} style={styles.card} accessibilityRole="button" accessibilityLabel={meal.title}>
      <View style={styles.topRow}>
        {meal.slot ? (
          <View style={styles.momentBadge}>
            <Text style={styles.momentBadgeText}>{t(`meals.card.moment.${meal.slot.period}`)}</Text>
          </View>
        ) : (
          meal.preferredPeriod && (
            <View style={styles.preferredBadge}>
              <Text style={styles.preferredBadgeText}>{t(`meals.preferredBadge_${meal.preferredPeriod}`)}</Text>
            </View>
          )
        )}
        <View style={[styles.courseTag, { backgroundColor: `${courseColor}1A` }]}>
          <Text style={[styles.courseText, { color: courseColor }]}>{t(`meals.courses.${meal.course}`)}</Text>
        </View>
        {isNew && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>{t('activities.newBadge')}</Text>
          </View>
        )}
        <View style={styles.spacer} />
        {/* Pas encore planifié : le groupe vote, il n'y a rien à acheter. */}
        {!meal.slot && (
          <View style={styles.votingTag}>
            <Text style={styles.votingTagText}>{t('meals.card.voting')}</Text>
          </View>
        )}
        {meal.slot && shoppingProgress && shoppingProgress.total > 0 && (
          <Tappable
            onPress={onOpenShopping}
            style={[styles.shoppingTag, shoppingDone && styles.shoppingTagDone]}
            accessibilityRole="button"
            accessibilityLabel={t('meals.shoppingProgressBadge', { done: shoppingProgress.done, total: shoppingProgress.total })}
          >
            {shoppingDone ? (
              <CircleCheckBig size={13} color={colors.success} />
            ) : (
              <ShoppingCart size={13} color={colors.warning} />
            )}
            <Text style={[styles.shoppingTagText, shoppingDone && styles.shoppingTagTextDone]}>
              {shoppingDone ? t('meals.shoppingDoneBadge') : t('meals.card.shoppingTodo')}
            </Text>
          </Tappable>
        )}
      </View>

      <Text style={styles.name}>{meal.title}</Text>
      {!!meal.proposedByName && (
        <Text style={styles.proposedBy}>{t('activities.proposedBy', { name: meal.proposedByName })}</Text>
      )}

      <View style={styles.metaRow}>
        {cooks.length > 0 && (
          <View
            style={styles.cookAvatars}
            accessible
            accessibilityLabel={cooks.map((member) => member.displayName).join(', ')}
          >
            {cooks.map((member, index) => (
              <MemberAvatar key={member.uid} member={member} size={22} overlap={index > 0} />
            ))}
          </View>
        )}

        <Text style={styles.metaText}>{t('meals.servingsCount', { count: meal.servings })}</Text>

        <Tappable onPress={() => onPress(meal)} style={styles.ingredientsLink} accessibilityRole="button" hitSlop={6}>
          <Text style={styles.ingredientsText}>{t('meals.ingredientsCount', { count: meal.ingredients.length })}</Text>
          <ChevronRight size={15} color={colors.primary} />
        </Tappable>

        {!!meal.recipeUrl && (
          <Tappable onPress={() => void openRecipe()} style={styles.recipeLink} accessibilityRole="link" hitSlop={6}>
            <Link2 size={14} color={colors.primary} />
            <Text style={styles.recipeLinkText}>{t('meals.card.recipe')}</Text>
          </Tappable>
        )}

        {!!meal.recipePhotoUrl && <RecipePhotoLink uri={meal.recipePhotoUrl} />}
      </View>

      {commentCount !== null && (
        <Tappable onPress={() => onOpenComments(meal)} style={styles.commentsLink} accessibilityRole="button">
          <MessageCircle size={15} color={colors.primary} />
          <Text style={styles.recipeLinkText}>
            {commentCount > 0 ? t('meals.comments.count', { count: commentCount }) : t('meals.comments.add')}
          </Text>
        </Tappable>
      )}

      <View style={styles.footerRow}>
        <MealVotes tripId={tripId} meal={meal} members={members} currentUid={currentUid} onVote={onVote} />
        <Tappable
          onPress={() => setIsPlanModalOpen(true)}
          style={[styles.whenChip, !meal.slot && styles.whenChipToPlan]}
          accessibilityRole="button"
          accessibilityLabel={meal.slot ? t('activities.replanButton') : t('activities.planButton')}
        >
          {meal.slot ? (
            <CalendarDays size={14} color={colors.textSecondary} />
          ) : (
            <CalendarPlus size={14} color={colors.primary} />
          )}
          <Text style={[styles.whenText, !meal.slot && styles.whenTextToPlan]}>
            {meal.slot
              ? `${formatDayShort(parseDayKey(meal.slot.day), i18n.language)} · ${t(`meals.periods.${meal.slot.period}`)}`
              : t('activities.planButton')}
          </Text>
        </Tappable>
      </View>

      <PlanMealModal
        meal={isPlanModalOpen ? meal : null}
        trip={trip}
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
    // Espacements resserrés pour voir plus de repas à l'écran (demande
    // d'Anaïs, 2026-12-27).
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    marginBottom: 10,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  spacer: { flex: 1 },
  momentBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
    backgroundColor: colors.textPrimary,
  },
  momentBadgeText: { ...typography.label, color: colors.surface, textTransform: 'uppercase', letterSpacing: 0.6 },
  preferredBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
  },
  preferredBadgeText: { ...typography.label, color: colors.textSecondary },
  courseTag: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radii.full },
  courseText: { ...typography.label },
  newBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
  },
  newBadgeText: { ...typography.caption, color: colors.surface, fontSize: 12, fontWeight: '700' },
  shoppingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 28,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.warningSoft,
  },
  votingTag: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  votingTagText: { ...typography.label, color: colors.textSecondary },
  shoppingTagDone: { backgroundColor: colors.successSoft },
  shoppingTagText: { ...typography.label, color: colors.warning },
  shoppingTagTextDone: { color: colors.success },
  name: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.xs, marginBottom: 6 },
  proposedBy: { ...typography.caption, color: colors.textSecondary, marginTop: -4, marginBottom: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  whenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  whenChipToPlan: { borderColor: colors.primary },
  whenText: { ...typography.caption, color: colors.textPrimary },
  whenTextToPlan: { color: colors.primary, fontWeight: '700' },
  cookAvatars: { flexDirection: 'row', alignItems: 'center' },
  metaText: { ...typography.caption, color: colors.textSecondary },
  recipeLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  recipeLinkText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  commentsLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32, marginTop: 2 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  ingredientsLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ingredientsText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
});
