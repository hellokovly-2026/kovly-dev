import { Check, Users, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_PERIODS, type Meal, type MealPeriodId, type MealSlot } from '../../../types/meal';
import type { Member } from '../../../types/trip';
import { isMealInTrip, presentMembers, type TripMealBounds } from '../presence';
import { getTripDays, toDayKey } from '../utils';
import DayPicker from './DayPicker';
import MemberAvatar from './MemberAvatar';

interface PlanMealModalProps {
  meal: Meal | null;
  // Dates et premier/dernier repas du voyage.
  trip: TripMealBounds;
  members: Member[];
  onClose: () => void;
  // servings : nouveaux couverts si l'utilisateur accepte de les caler sur
  // les présents à ce repas ; undefined = couverts inchangés.
  onSubmit: (slot: MealSlot | null, servings?: number) => Promise<void>;
}

// Même principe que PlanActivityModal, mais un repas ne se planifie que sur
// Midi ou Soir — pas d'horaire précis à ajuster.
export default function PlanMealModal({
  meal,
  trip,
  members,
  onClose,
  onSubmit,
}: PlanMealModalProps) {
  const { t, i18n } = useTranslation();
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<MealPeriodId | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Décochée par défaut : ajuster les couverts aux présents reste un choix
  // explicite, pour ne pas écraser un nombre saisi à la main en
  // replanifiant (tests par agents, 2026-12-14).
  const [adjustServings, setAdjustServings] = useState(false);

  const tripDays = useMemo(() => getTripDays(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);

  useEffect(() => {
    if (!meal) return;
    setSelectedDay(meal.slot?.day ?? toDayKey(tripDays[0] ?? trip.startDate));
    // Moment souhaité à la proposition (« Plutôt dîner ») présélectionné ;
    // sans avis, rien : on choisit Déjeuner ou Dîner (2026-12-15).
    setSelectedPeriod(meal.slot?.period ?? meal.preferredPeriod ?? null);
    setAdjustServings(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal]);

  // Jour d'arrivée / de départ : seul le créneau compris dans le voyage.
  const periods = selectedDay ? MEAL_PERIODS.filter((period) => isMealInTrip(trip, selectedDay, period)) : MEAL_PERIODS;
  useEffect(() => {
    if (!selectedDay) return;
    if (selectedPeriod && periods.length > 0 && !periods.includes(selectedPeriod)) setSelectedPeriod(periods[0]);
    else if (!selectedPeriod && periods.length === 1) setSelectedPeriod(periods[0]);
  }, [selectedDay, periods, selectedPeriod]);

  const present = useMemo(
    () => (selectedDay && selectedPeriod ? presentMembers(members, selectedDay, selectedPeriod) : []),
    [members, selectedDay, selectedPeriod]
  );
  const canAdjust = !!meal && members.length > 0 && present.length > 0 && present.length !== meal.servings;

  async function handleSave() {
    if (!selectedPeriod) return;
    setIsSubmitting(true);
    try {
      await onSubmit(
        { day: selectedDay, period: selectedPeriod },
        canAdjust && adjustServings ? present.length : undefined
      );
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
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <Text style={styles.sectionLabel}>{t('activities.dayLabel')}</Text>
          <DayPicker days={tripDays} selectedDay={selectedDay} onSelectDay={setSelectedDay} locale={i18n.language} />

          <Text style={[styles.sectionLabel, styles.periodLabel]}>{t('meals.periodLabel')}</Text>
          <View style={styles.chipRow}>
            {periods.map((period) => {
              const isSelected = selectedPeriod === period;
              return (
                <Tappable
                  key={period}
                  onPress={() => setSelectedPeriod(period)}
                  style={[styles.periodChip, isSelected && styles.chipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                    {t(`meals.periods.${period}`)}
                  </Text>
                </Tappable>
              );
            })}
          </View>

          {members.length > 0 && (
            <View style={styles.presentRow}>
              <Users size={15} color={colors.textSecondary} />
              <View style={styles.presentAvatars}>
                {present.slice(0, 6).map((member, index) => (
                  <View key={member.uid} style={[styles.presentAvatar, index > 0 && styles.presentAvatarOverlap]}>
                    <MemberAvatar member={member} size={22} />
                  </View>
                ))}
              </View>
              <Text style={styles.presentText}>{t('presence.presentAtMeal', { count: present.length })}</Text>
            </View>
          )}

          {canAdjust && meal && (
            <Tappable
              onPress={() => setAdjustServings((value) => !value)}
              style={styles.adjustRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: adjustServings }}
            >
              <View style={[styles.checkbox, adjustServings && styles.checkboxOn]}>
                {adjustServings && <Check size={14} color={colors.surface} strokeWidth={3} />}
              </View>
              <Text style={styles.adjustText}>
                {t('presence.adjustServingsTo', { count: present.length, current: meal.servings })}
              </Text>
            </Tappable>
          )}

          <Pressable
            onPress={() => void handleSave()}
            disabled={isSubmitting || !selectedPeriod}
            style={({ pressed }) => [styles.saveButton, (pressed || isSubmitting) && styles.saveButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.saveButtonText}>
              {isSubmitting ? t('activities.saveLoading') : t('activities.saveButton')}
            </Text>
          </Pressable>

          {meal?.slot && (
            <Tappable onPress={() => void handleRemove()} style={styles.removeButton} accessibilityRole="button">
              <Text style={styles.removeButtonText}>{t('activities.removeFromPlan')}</Text>
            </Tappable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  presentRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md },
  presentAvatars: { flexDirection: 'row' },
  presentAvatar: { borderRadius: radii.full, borderWidth: 1.5, borderColor: colors.background },
  presentAvatarOverlap: { marginLeft: -8 },
  presentText: { ...typography.caption, color: colors.textSecondary },
  adjustRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, marginTop: spacing.xs },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  adjustText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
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
