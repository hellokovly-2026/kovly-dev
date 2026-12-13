import { CalendarX2 } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatDayNumber, formatWeekdayShort, toDayKey } from '../utils';

interface DayPickerProps {
  days: Date[];
  // '' = aucun jour choisi (non planifié).
  selectedDay: string;
  onSelectDay: (dayKey: string) => void;
  locale: string;
  // Si fourni, une première carte "Non planifié" permet de revenir à ''.
  unplannedLabel?: string;
}

// Choix d'un jour du séjour sur une seule ligne qui défile horizontalement
// (calendriers compacts d'Airbnb, Booking, Google Agenda) au lieu d'une
// grille de chips qui grandit avec la durée du séjour. Chaque carte montre le
// jour de la semaine, le numéro et le mois en petit ; le jour choisi est
// ramené dans le champ de vision à l'ouverture (utile pour une modification).
// Même langage visuel que DayStrip (onglet Planning).
export default function DayPicker({ days, selectedDay, onSelectDay, locale, unplannedLabel }: DayPickerProps) {
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const hasScrolled = useRef(false);

  function scrollToSelected() {
    if (hasScrolled.current || !selectedDay) return;
    const x = offsets.current[selectedDay];
    if (x === undefined) return;
    hasScrolled.current = true;
    scrollRef.current?.scrollTo({ x: Math.max(0, x - spacing.xl), animated: false });
  }

  useEffect(() => {
    hasScrolled.current = false;
  }, [days]);

  const monthFormatter = new Intl.DateTimeFormat(locale, { month: 'short' });

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {unplannedLabel !== undefined && (
        <Tappable
          onPress={() => onSelectDay('')}
          style={[styles.card, styles.unplannedCard, !selectedDay && styles.cardSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: !selectedDay }}
        >
          <CalendarX2 size={16} color={!selectedDay ? colors.surface : colors.textSecondary} strokeWidth={1.75} />
          <Text style={[styles.unplannedText, !selectedDay && styles.textSelected]} numberOfLines={2}>
            {unplannedLabel}
          </Text>
        </Tappable>
      )}
      {days.map((day) => {
        const dayKey = toDayKey(day);
        const isSelected = dayKey === selectedDay;
        const fullLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(day);
        return (
          <Tappable
            key={dayKey}
            onPress={() => onSelectDay(dayKey)}
            onLayout={(event) => {
              offsets.current[dayKey] = event.nativeEvent.layout.x;
              if (dayKey === selectedDay) scrollToSelected();
            }}
            style={[styles.card, isSelected && styles.cardSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={fullLabel}
          >
            <Text style={[styles.weekday, isSelected && styles.weekdaySelected]}>{formatWeekdayShort(day, locale)}</Text>
            <Text style={[styles.dayNumber, isSelected && styles.textSelected]}>{formatDayNumber(day, locale)}</Text>
            <Text style={[styles.month, isSelected && styles.monthSelected]}>{monthFormatter.format(day)}</Text>
          </Tappable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.xs },
  card: {
    flexShrink: 0,
    minWidth: 54,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  unplannedCard: { width: 64, paddingHorizontal: 4, gap: 2 },
  unplannedText: { ...typography.caption, fontSize: 12, lineHeight: 14, fontWeight: '600', color: colors.textPrimary, textAlign: 'center' },
  weekday: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  weekdaySelected: { color: colors.primaryOnDark },
  dayNumber: { ...typography.h2, fontSize: 18, color: colors.textPrimary },
  month: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  monthSelected: { color: colors.textOnDarkMuted },
  textSelected: { color: colors.surface },
});
