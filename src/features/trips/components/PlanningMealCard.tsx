import { ChevronRight, TriangleAlert, Users, UtensilsCrossed } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_COURSE_COLORS, MEAL_COLOR, MEAL_COURSES, MEAL_PERIOD_TIMES, type Meal, type MealPeriodId } from '../../../types/meal';
import { formatTimeOfDay } from '../utils';

interface PlanningMealCardProps {
  period: MealPeriodId;
  meals: Meal[];
  onOpenMeal: (meal: Meal) => void;
  // Participants présents à ce repas (jours de présence) ; null si inconnu.
  presentCount: number | null;
  conflictNames?: string[];
}

// Carte de la vue "Jour" du Planning pour un créneau de repas (Midi/Soir) :
// regroupe les plats de ce créneau (entrée, plat, dessert) dans une seule
// carte, comme on lit un menu, plutôt qu'une carte par plat. Chaque plat
// ouvre sa fiche (même écran que depuis l'onglet Repas).
export default function PlanningMealCard({
  period,
  meals,
  onOpenMeal,
  presentCount,
  conflictNames = [],
}: PlanningMealCardProps) {
  const { t, i18n } = useTranslation();
  const times = MEAL_PERIOD_TIMES[period];
  const sortedMeals = [...meals].sort((a, b) => MEAL_COURSES.indexOf(a.course) - MEAL_COURSES.indexOf(b.course));

  return (
    <View style={styles.card}>
      <View style={styles.timeRow}>
        <UtensilsCrossed size={13} color={colors.textSecondary} />
        <Text style={styles.time}>
          {t(`meals.periods.${period}`)} · {formatTimeOfDay(times.startMinutes, i18n.language)}
        </Text>
        {presentCount !== null && (
          <View style={styles.presentTag}>
            <Users size={12} color={colors.textSecondary} />
            <Text style={styles.presentText}>{t('presence.presentCount', { count: presentCount })}</Text>
          </View>
        )}
      </View>
      {conflictNames.length > 0 && (
        <View style={styles.conflictTag}>
          <TriangleAlert size={12} color={colors.danger} />
          <Text style={styles.conflictTagText}>{t('activities.conflictBadge', { names: conflictNames.join(', ') })}</Text>
        </View>
      )}

      {sortedMeals.map((meal, index) => (
        <Pressable
          key={meal.id}
          onPress={() => onOpenMeal(meal)}
          style={({ pressed }) => [styles.mealRow, index > 0 && styles.mealRowDivider, pressed && styles.mealRowPressed]}
          accessibilityRole="button"
          accessibilityLabel={`${t(`meals.courses.${meal.course}`)} : ${meal.title}`}
        >
          <View style={[styles.courseTag, { backgroundColor: `${MEAL_COURSE_COLORS[meal.course]}1A` }]}>
            <Text style={[styles.courseText, { color: MEAL_COURSE_COLORS[meal.course] }]}>{t(`meals.courses.${meal.course}`)}</Text>
          </View>
          <View style={styles.mealText}>
            <Text style={styles.mealTitle} numberOfLines={1}>
              {meal.title}
            </Text>
            <Text style={styles.mealMeta}>{t('planning.servings', { count: meal.servings })}</Text>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderLeftWidth: 4,
    borderLeftColor: MEAL_COLOR,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: spacing.xs },
  presentTag: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' },
  presentText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  conflictTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: `${colors.danger}1A`,
  },
  conflictTagText: { ...typography.caption, color: colors.danger, fontWeight: '700', flexShrink: 1 },

  time: { ...typography.bodyMedium, color: colors.textSecondary },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingVertical: spacing.xs },
  mealRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  mealRowPressed: { opacity: 0.6 },
  courseTag: {
    minWidth: 64,
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: `${MEAL_COLOR}26`,
  },
  courseText: { ...typography.caption, color: colors.warning, fontWeight: '700' },
  mealText: { flex: 1 },
  mealTitle: { ...typography.h2, fontSize: 17, color: colors.textPrimary },
  mealMeta: { ...typography.caption, color: colors.textSecondary },
});
