import { Check } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEAL_PERIODS, type MealPeriodId } from '../../../types/meal';
import { allPresenceKeys, isMealInTrip, presenceKey, type TripMealBounds } from '../presence';
import { formatWeekdayShort, getTripDays, toDayKey } from '../utils';

interface PresencePickerProps {
  trip: TripMealBounds;
  // null = tout le séjour ; sinon les créneaux cochés.
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}

// "Tu es là…" : tout le séjour (par défaut) ou certains jours, au grain du
// repas (Midi / Soir) pour que les couverts de chaque repas soient justes.
// Les repas hors voyage (avant l'arrivée, après le départ) n'ont pas de case.
export default function PresencePicker({ trip, value, onChange }: PresencePickerProps) {
  const { t, i18n } = useTranslation();
  const days = useMemo(() => getTripDays(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);
  const allKeys = useMemo(() => allPresenceKeys(trip), [trip]);
  const isWholeTrip = value === null;
  const selected = useMemo(() => new Set(value ?? []), [value]);

  function chooseSomeDays() {
    // Part de "tout coché" : on décoche ses absences plutôt que de tout cocher.
    if (isWholeTrip) onChange(allKeys);
  }

  function toggle(keys: string[]) {
    const allOn = keys.every((key) => selected.has(key));
    const next = new Set(selected);
    keys.forEach((key) => (allOn ? next.delete(key) : next.add(key)));
    onChange(allKeys.filter((key) => next.has(key)));
  }

  const allChecked = allKeys.every((key) => selected.has(key));

  const monthFormat = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' });

  return (
    <View>
      <View style={styles.modeRow}>
        {[
          { id: 'whole', label: t('presence.wholeTrip'), active: isWholeTrip, onPress: () => onChange(null) },
          { id: 'some', label: t('presence.someDays'), active: !isWholeTrip, onPress: chooseSomeDays },
        ].map((option) => (
          <Tappable
            key={option.id}
            onPress={option.onPress}
            style={[styles.modeOption, option.active && styles.modeOptionActive]}
            accessibilityRole="radio"
            accessibilityState={{ checked: option.active }}
          >
            <View style={[styles.radio, option.active && styles.radioActive]}>
              {option.active && <View style={styles.radioDot} />}
            </View>
            <Text style={[styles.modeText, option.active && styles.modeTextActive]}>{option.label}</Text>
          </Tappable>
        ))}
      </View>

      {!isWholeTrip && (
        <View style={styles.daysCard}>
          <View style={styles.bulkRow}>
            <Tappable
              onPress={() => onChange(allChecked ? [] : allKeys)}
              style={styles.bulkButton}
              hitSlop={6}
              accessibilityRole="button"
            >
              <Text style={styles.bulkText}>{allChecked ? t('presence.uncheckAll') : t('presence.checkAll')}</Text>
            </Tappable>
          </View>
          <View style={[styles.dayRow, styles.dayRowBorder]}>
            <Text style={[styles.dayLabel, styles.columnHeader]}>{t('presence.dayColumn')}</Text>
            {MEAL_PERIODS.map((period) => (
              <Text key={period} style={[styles.periodHeader, styles.columnHeader]}>
                {t(`meals.periods.${period}`)}
              </Text>
            ))}
          </View>
          {days.map((day) => {
            const dayKey = toDayKey(day);
            const dayKeys = MEAL_PERIODS.filter((period) => isMealInTrip(trip, dayKey, period)).map((period) =>
              presenceKey(dayKey, period)
            );
            return (
              <View key={dayKey} style={[styles.dayRow, styles.dayRowBorder]}>
                <Tappable
                  onPress={() => toggle(dayKeys)}
                  style={styles.dayLabelButton}
                  accessibilityRole="button"
                  accessibilityLabel={t('presence.toggleDay', { day: monthFormat.format(day) })}
                >
                  <Text style={styles.dayLabel}>
                    <Text style={styles.weekday}>{formatWeekdayShort(day, i18n.language)} </Text>
                    {monthFormat.format(day)}
                  </Text>
                </Tappable>
                {MEAL_PERIODS.map((period: MealPeriodId) => {
                  if (!isMealInTrip(trip, dayKey, period)) return <View key={period} style={styles.periodCell} />;
                  const key = presenceKey(dayKey, period);
                  const isOn = selected.has(key);
                  return (
                    <View key={period} style={styles.periodCell}>
                      <Tappable
                        onPress={() => toggle([key])}
                        style={[styles.checkbox, isOn && styles.checkboxOn]}
                        hitSlop={8}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: isOn }}
                        accessibilityLabel={`${monthFormat.format(day)} · ${t(`meals.periods.${period}`)}`}
                      >
                        {isOn && <Check size={16} color={colors.surface} strokeWidth={3} />}
                      </Tappable>
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const PERIOD_COLUMN = 64;

const styles = StyleSheet.create({
  modeRow: { gap: spacing.xs },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeOptionActive: { borderColor: colors.primary },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  modeText: { ...typography.bodyMedium, color: colors.textPrimary },
  modeTextActive: { color: colors.textPrimary },
  daysCard: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  dayRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  bulkRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  bulkButton: { minHeight: 40, justifyContent: 'center' },
  bulkText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  dayRowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  columnHeader: { ...typography.caption, color: colors.textSecondary },
  dayLabelButton: { flex: 1, minHeight: 44, justifyContent: 'center' },
  dayLabel: { ...typography.body, color: colors.textPrimary, flex: 1 },
  weekday: { color: colors.textSecondary, textTransform: 'capitalize' },
  periodHeader: { width: PERIOD_COLUMN, textAlign: 'center' },
  periodCell: { width: PERIOD_COLUMN, alignItems: 'center' },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
