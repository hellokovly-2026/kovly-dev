import { ScrollView, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatDayNumber, formatWeekdayShort, toDayKey } from '../utils';

interface DayStripProps {
  days: Date[];
  selectedDay: string;
  onSelectDay: (dayKey: string) => void;
  locale: string;
  // Pastilles colorées sous chaque jour (une par activité planifiée ce
  // jour-là, couleur = catégorie) — reprend le principe des "actDots" de
  // references/vacances-copains/App.jsx.
  dotsByDay: Record<string, string[]>;
}

const MAX_VISIBLE_DOTS = 6;

// Reprend le vc-daychip de la référence : jour de la semaine (petit,
// majuscules) au-dessus du numéro du jour (grand), puis les pastilles
// d'activités — chips étroites plutôt qu'un texte combiné sur une ligne.
export default function DayStrip({ days, selectedDay, onSelectDay, locale, dotsByDay }: DayStripProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {days.map((day) => {
        const dayKey = toDayKey(day);
        const isSelected = dayKey === selectedDay;
        const dots = (dotsByDay[dayKey] ?? []).slice(0, MAX_VISIBLE_DOTS);
        return (
          <Tappable
            key={dayKey}
            onPress={() => onSelectDay(dayKey)}
            style={[styles.chip, isSelected && styles.chipSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
          >
            <Text style={[styles.dow, isSelected && styles.dowSelected]}>{formatWeekdayShort(day, locale)}</Text>
            <Text style={[styles.dnum, isSelected && styles.dnumSelected]}>{formatDayNumber(day, locale)}</Text>
            {dots.length > 0 && (
              <View style={styles.dotsRow}>
                {dots.map((color, index) => (
                  <View key={index} style={[styles.dot, { backgroundColor: isSelected ? colors.surface : color }]} />
                ))}
              </View>
            )}
          </Tappable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 7, paddingVertical: spacing.xs, paddingBottom: spacing.sm },
  chip: {
    flexShrink: 0,
    minWidth: 48,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 1,
  },
  chipSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  dow: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dowSelected: { color: colors.primary },
  dnum: { ...typography.h2, fontSize: 17, color: colors.textPrimary },
  dnumSelected: { color: colors.surface },
  dotsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 2, marginTop: 4, maxWidth: 32 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
