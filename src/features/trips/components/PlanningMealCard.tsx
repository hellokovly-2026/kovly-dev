import { ChevronRight, UtensilsCrossed } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_COLOR, MEAL_COURSES, MEAL_PERIOD_TIMES, type Meal, type MealPeriodId } from '../../../types/meal';
import { formatTimeOfDay } from '../utils';

interface PlanningMealCardProps {
  period: MealPeriodId;
  meals: Meal[];
  onOpenMeal: (meal: Meal) => void;
}

// Carte de la vue "Jour" du Planning pour un créneau de repas (Midi/Soir) :
// regroupe les plats de ce créneau (entrée, plat, dessert) dans une seule
// carte, comme on lit un menu, plutôt qu'une carte par plat. Chaque plat
// ouvre sa fiche (même écran que depuis l'onglet Repas).
export default function PlanningMealCard({ period, meals, onOpenMeal }: PlanningMealCardProps) {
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
      </View>

      {sortedMeals.map((meal, index) => (
        <Pressable
          key={meal.id}
          onPress={() => onOpenMeal(meal)}
          style={({ pressed }) => [styles.mealRow, index > 0 && styles.mealRowDivider, pressed && styles.mealRowPressed]}
          accessibilityRole="button"
          accessibilityLabel={`${t(`meals.courses.${meal.course}`)} : ${meal.title}`}
        >
          <View style={styles.courseTag}>
            <Text style={styles.courseText}>{t(`meals.courses.${meal.course}`)}</Text>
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
    shadowColor: '#22304A',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: spacing.xs },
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
  courseText: { ...typography.caption, color: '#9A6410', fontWeight: '700' },
  mealText: { flex: 1 },
  mealTitle: { ...typography.h2, fontSize: 17, color: colors.textPrimary },
  mealMeta: { ...typography.caption, color: colors.textSecondary },
});
