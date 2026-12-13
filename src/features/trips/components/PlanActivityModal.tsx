import { X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_PLAN_PARTS, planPartForMoment, type Activity, type ActivitySlot } from '../../../types/activity';
import { getTripDays, toDayKey } from '../utils';
import SlotFields from './SlotFields';
import DayPicker from './DayPicker';

interface PlanActivityModalProps {
  activity: Activity | null;
  tripStartDate: Date;
  tripEndDate: Date;
  onClose: () => void;
  onSubmit: (slot: ActivitySlot | null) => Promise<void>;
}

// Bottom-sheet : jour + créneau rapide (préremplit début/fin, ajustables via
// SlotFields), validé explicitement par "Enregistrer" — reprend le principe
// du PlanPicker de references/vacances-copains/App.jsx, étendu avec des
// horaires précis modifiables.
export default function PlanActivityModal({
  activity,
  tripStartDate,
  tripEndDate,
  onClose,
  onSubmit,
}: PlanActivityModalProps) {
  const { t, i18n } = useTranslation();
  const [selectedDay, setSelectedDay] = useState('');
  const [startMinutes, setStartMinutes] = useState(ACTIVITY_PLAN_PARTS[0].startMinutes);
  const [endMinutes, setEndMinutes] = useState(ACTIVITY_PLAN_PARTS[0].endMinutes);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const tripDays = useMemo(() => getTripDays(tripStartDate, tripEndDate), [tripStartDate, tripEndDate]);

  useEffect(() => {
    if (!activity) return;
    setSelectedDay(activity.slot?.day ?? toDayKey(tripDays[0] ?? tripStartDate));
    // Sans créneau existant, on part du moment privilégié de l'activité.
    const defaultPart = planPartForMoment(activity.moment) ?? ACTIVITY_PLAN_PARTS[0];
    setStartMinutes(activity.slot?.startMinutes ?? defaultPart.startMinutes);
    setEndMinutes(activity.slot?.endMinutes ?? defaultPart.endMinutes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity]);

  async function handleSave() {
    setIsSubmitting(true);
    try {
      await onSubmit({ day: selectedDay, startMinutes, endMinutes });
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
    <Modal visible={activity !== null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('activities.planModalTitle')}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <Text style={styles.sectionLabel}>{t('activities.dayLabel')}</Text>
          <DayPicker days={tripDays} selectedDay={selectedDay} onSelectDay={setSelectedDay} locale={i18n.language} />

          <View style={styles.slotFieldsWrapper}>
            <SlotFields
              startMinutes={startMinutes}
              endMinutes={endMinutes}
              onStartChange={setStartMinutes}
              onEndChange={setEndMinutes}
            />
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

          {activity?.slot && (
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
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
  slotFieldsWrapper: { marginTop: spacing.md },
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
