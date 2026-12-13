import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, sectionLabelStyle, spacing, TOUCH_TARGET, typography } from '../../../theme';
import type { MealPeriodId, TripMealBound } from '../../../types/meal';
import { tripMealSlots } from '../presence';
import { toDayKey } from '../utils';

type Bounds = { firstMealPeriod: TripMealBound; lastMealPeriod: TripMealBound };

interface MealBoundsPickerProps {
  startDate: Date;
  endDate: Date;
  firstMealPeriod: TripMealBound;
  lastMealPeriod: TripMealBound;
  onChange: (bounds: Bounds) => void;
}

// Repas comptés le premier et le dernier jour : on coche Déjeuner et/ou
// Dîner pour chacun des deux jours, et une phrase résume la période
// ("du dîner du ven. 4 juin au déjeuner du dim. 6 juin inclus").
// Pas de trou possible : à l'arrivée, le déjeuner implique le dîner ; au
// départ, le dîner implique le déjeuner. Il reste toujours au moins un repas.
export default function MealBoundsPicker({ startDate, endDate, firstMealPeriod, lastMealPeriod, onChange }: MealBoundsPickerProps) {
  const { t, i18n } = useTranslation();
  const dayFormat = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', day: 'numeric', month: 'long' });
  const isSingleDay = toDayKey(startDate) === toDayKey(endDate);

  // Applique un changement seulement s'il laisse au moins un repas.
  function apply(next: Bounds) {
    if (tripMealSlots({ startDate, endDate, ...next }).length === 0) return;
    onChange(next);
  }

  const arrival = { midi: firstMealPeriod === 'midi', soir: firstMealPeriod !== 'aucun' };
  const departure = { midi: lastMealPeriod !== 'aucun', soir: lastMealPeriod === 'soir' };

  function toggleArrival(period: MealPeriodId) {
    const first: TripMealBound =
      period === 'midi' ? (arrival.midi ? 'soir' : 'midi') : arrival.soir ? 'aucun' : 'soir';
    apply({ firstMealPeriod: first, lastMealPeriod });
  }

  function toggleDeparture(period: MealPeriodId) {
    const last: TripMealBound =
      period === 'soir' ? (departure.soir ? 'midi' : 'soir') : departure.midi ? 'aucun' : 'midi';
    apply({ firstMealPeriod, lastMealPeriod: last });
  }

  // Voyage d'un seul jour : une seule ligne, les deux repas de ce jour.
  function toggleSingleDay(period: MealPeriodId) {
    const midi = period === 'midi' ? !(firstMealPeriod === 'midi') : firstMealPeriod === 'midi';
    const soir = period === 'soir' ? !(lastMealPeriod === 'soir') : lastMealPeriod === 'soir';
    if (!midi && !soir) return;
    apply({ firstMealPeriod: midi ? 'midi' : 'soir', lastMealPeriod: soir ? 'soir' : 'midi' });
  }

  const slots = tripMealSlots({ startDate, endDate, firstMealPeriod, lastMealPeriod });
  const first = slots[0];
  const last = slots[slots.length - 1];
  const summary = !first
    ? null
    : slots.length === 1
      ? t('mealBounds.summarySingle', { meal: t(`mealBounds.mealNames.${first.period}`), day: dayFormat.format(first.day) })
      : t('mealBounds.summary', {
          firstMeal: t(`mealBounds.mealNames.${first.period}`),
          firstDay: dayFormat.format(first.day),
          lastMeal: t(`mealBounds.mealNames.${last.period}`),
          lastDay: dayFormat.format(last.day),
        });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('mealBounds.title')}</Text>
      {isSingleDay ? (
        <DayCard
          label={dayFormat.format(startDate)}
          checked={{ midi: firstMealPeriod === 'midi', soir: lastMealPeriod === 'soir' }}
          onToggle={toggleSingleDay}
        />
      ) : (
        <>
          <DayCard
            label={t('mealBounds.arrival', { day: dayFormat.format(startDate) })}
            checked={arrival}
            onToggle={toggleArrival}
          />
          <DayCard
            label={t('mealBounds.departure', { day: dayFormat.format(endDate) })}
            checked={departure}
            onToggle={toggleDeparture}
          />
        </>
      )}
      {summary && (
        <Text style={styles.summary} accessibilityLiveRegion="polite">
          {summary}
        </Text>
      )}
    </View>
  );
}

interface DayCardProps {
  label: string;
  checked: Record<MealPeriodId, boolean>;
  onToggle: (period: MealPeriodId) => void;
}

function DayCard({ label, checked, onToggle }: DayCardProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {(['midi', 'soir'] as const).map((period) => {
          const isOn = checked[period];
          const name = t(`mealBounds.mealLabels.${period}`);
          return (
            <Tappable
              key={period}
              onPress={() => onToggle(period)}
              style={[styles.chip, isOn && styles.chipOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isOn }}
              accessibilityLabel={`${label} · ${name}`}
            >
              {isOn && <Check size={16} color={colors.surface} strokeWidth={2.75} />}
              <Text style={[styles.chipText, isOn && styles.chipTextOn]}>{name}</Text>
            </Tappable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.md },
  title: sectionLabelStyle,
  card: { backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md, gap: spacing.sm },
  cardLabel: { ...typography.caption, color: colors.textSecondary },
  chipRow: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.bodyMedium, color: colors.textSecondary },
  chipTextOn: { color: colors.surface, fontWeight: '700' },
  summary: { ...typography.body, color: colors.textPrimary },
});
