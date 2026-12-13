import { X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_PERIODS, type Meal, type MealPeriodId, type MealSlot } from '../../../types/meal';
import { formatDayLabel, getTripDays, toDayKey } from '../utils';

interface PlanMealModalProps {
  meal: Meal | null;
  tripStartDate: Date;
  tripEndDate: Date;
  onClose: () => void;
  onSubmit: (slot: MealSlot | null) => Promise<void>;
}

// Même principe que PlanActivityModal, mais un repas ne se planifie que sur
// Midi ou Soir — pas d'horaire précis à ajuster.
export default function PlanMealModal({ meal, tripStartDate, tripEndDate, onClose, onSubmit }: PlanMealModalProps) {
  const { t, i18n } = useTranslation();
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<MealPeriodId>('midi');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tripDays = useMemo(() => getTripDays(tripStartDate, tripEndDate), [tripStartDate, tripEndDate]);

  useEffect(() => {
    if (!meal) return;
    setSelectedDay(meal.slot?.day ?? toDayKey(tripDays[0] ?? tripStartDate));
    setSelectedPeriod(meal.slot?.period ?? 'midi');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal]);

  async function handleSave() {
    setIsSubmitting(true);
    try {
      await onSubmit({ day: selectedDay, period: selectedPeriod });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRemove() {
    await onSubmit(null);
    onClose();
  }

  return (
    <Modal visible={meal !== null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('meals.planModalTitle')}</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>{t('activities.dayLabel')}</Text>
          <View style={styles.chipRow}>
            {tripDays.map((day) => {
              const dayKey = toDayKey(day);
              const isSelected = selectedDay === dayKey;
              return (
                <Pressable
                  key={dayKey}
                  onPress={() => setSelectedDay(dayKey)}
                  style={[styles.chip, isSelected && styles.chipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {formatDayLabel(day, i18n.language)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionLabel, styles.periodLabel]}>{t('meals.periodLabel')}</Text>
          <View style={styles.chipRow}>
            {MEAL_PERIODS.map((period) => {
              const isSelected = selectedPeriod === period;
              return (
                <Pressable
                  key={period}
                  onPress={() => setSelectedPeriod(period)}
                  style={[styles.periodChip, isSelected && styles.chipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {t(`meals.periods.${period}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => void handleSave()}
            disabled={isSubmitting}
            style={({ pressed }) => [styles.saveButton, (pressed || isSubmitting) && styles.saveButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.saveButtonText}>
              {isSubmitting ? t('activities.saveLoading') : t('activities.saveButton')}
            </Text>
          </Pressable>

          {meal?.slot && (
            <Pressable onPress={() => void handleRemove()} style={styles.removeButton} accessibilityRole="button">
              <Text style={styles.removeButtonText}>{t('activities.removeFromPlan')}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(34, 48, 74, 0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary },
  sectionLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  periodLabel: { marginTop: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  periodChip: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
  saveButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.lg,
  },
  saveButtonPressed: { opacity: 0.85 },
  saveButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  removeButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm },
  removeButtonText: { ...typography.bodyMedium, color: colors.danger },
});
