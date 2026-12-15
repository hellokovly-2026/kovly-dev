import { useEffect, useRef, useState } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, readableTextOn, spacing, typography } from '../../../theme';
import { formatDayNumber, formatTimeOfDay, formatWeekdayShort, toDayKey } from '../utils';
import { useTabBarSpace } from '../../../navigation/tabBarSpace';

// Un bloc du calendrier, quelle que soit sa nature (activité, créneau de
// repas…) : l'écran appelant traduit ses données dans ce format.
export interface CalendarEvent {
  id: string;
  start: number;
  end: number;
  color: string;
  title: string;
  // Ligne secondaire (« 3 plats ») et libellé lu par les lecteurs d'écran
  // quand le titre seul ne suffit pas (détail des plats d'un repas).
  subtitle?: string;
  accessibilityLabel?: string;
  onPress: () => void;
  // Chevauche une autre activité ou un repas (voir findConflicts).
  hasConflict?: boolean;
}

interface WeekCalendarProps {
  days: Date[];
  eventsByDay: Record<string, CalendarEvent[]>;
  locale: string;
}

const ROW_HEIGHT = 50;
const HOUR_COLUMN_WIDTH = 32;
const DEFAULT_START_HOUR = 8;
const DEFAULT_END_HOUR = 24;
// Assez grand pour montrer 8h-20h sans avoir à défiler (13 lignes) sur la
// plupart des écrans, tout en restant borné sur les petits appareils.
const GRID_MAX_HEIGHT = 650;
// "Semaine glissante" : jusqu'à 7 jours tiennent directement dans la
// largeur de l'écran (comme la référence) ; au-delà, la largeur de colonne
// reste celle d'une semaine de 7 et on défile horizontalement pour voir la
// suite, plutôt que de rétrécir indéfiniment les colonnes.
const MAX_VISIBLE_COLUMNS = 7;
const FALLBACK_CONTAINER_WIDTH = 320;

interface PositionedEvent {
  event: CalendarEvent;
  start: number;
  end: number;
  col: number;
  ncols: number;
}

// Portage direct de layoutDay() de references/vacances-copains/App.jsx :
// regroupe les activités qui se chevauchent en "clusters" et leur attribue
// une colonne chacune (col/ncols) pour un affichage côte à côte plutôt qu'un
// empilement illisible.
function layoutDayEvents(dayEvents: CalendarEvent[]): PositionedEvent[] {
  const events: PositionedEvent[] = dayEvents
    .map((e) => ({ event: e, start: e.start, end: e.end, col: 0, ncols: 1 }))
    .sort((x, y) => x.start - y.start || x.end - y.end);

  const out: PositionedEvent[] = [];
  let cluster: PositionedEvent[] = [];
  let clusterEnd = -1;

  function flush() {
    const colsEnd: number[] = [];
    cluster.forEach((ev) => {
      let placed = -1;
      for (let c = 0; c < colsEnd.length; c++) {
        if (colsEnd[c] <= ev.start) {
          placed = c;
          break;
        }
      }
      if (placed < 0) {
        placed = colsEnd.length;
        colsEnd.push(ev.end);
      } else {
        colsEnd[placed] = ev.end;
      }
      ev.col = placed;
    });
    cluster.forEach((ev) => {
      ev.ncols = colsEnd.length;
      out.push(ev);
    });
    cluster = [];
    clusterEnd = -1;
  }

  events.forEach((ev) => {
    if (cluster.length && ev.start >= clusterEnd) flush();
    cluster.push(ev);
    clusterEnd = Math.max(clusterEnd, ev.end);
  });
  if (cluster.length) flush();

  return out;
}

export default function WeekCalendar({ days, eventsByDay, locale }: WeekCalendarProps) {
  const tabBarSpace = useTabBarSpace();
  const [containerWidth, setContainerWidth] = useState(FALLBACK_CONTAINER_WIDTH);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  const dayColumnWidth = Math.max((containerWidth - HOUR_COLUMN_WIDTH) / Math.min(days.length, MAX_VISIBLE_COLUMNS), 64);

  const allPlanned = Object.values(eventsByDay).flat();
  // La plage d'heures s'élargit si un évènement déborde de la journée
  // "classique" 8h-24h, pour ne jamais le couper.
  const startHour = Math.min(DEFAULT_START_HOUR, ...allPlanned.map((e) => Math.floor(e.start / 60)));
  const endHourRaw = Math.max(DEFAULT_END_HOUR, ...allPlanned.map((e) => Math.ceil(e.end / 60)));
  const endHour = Math.min(endHourRaw, 24);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const gridHeight = hours.length * ROW_HEIGHT;

  // À l'ouverture, la grille défile jusqu'au premier élément planifié (moins
  // une demi-heure de marge) : avec des dîners à 19 h 30, la semaine
  // paraissait vide en s'ouvrant à 8 h (tests par agents, B-9). Une seule
  // fois, pour ne pas reprendre la main si on a déjà défilé.
  const verticalScrollRef = useRef<ScrollView>(null);
  const hasAutoScrolled = useRef(false);
  const firstStart = allPlanned.length > 0 ? Math.min(...allPlanned.map((e) => e.start)) : null;
  useEffect(() => {
    if (hasAutoScrolled.current || firstStart === null) return;
    hasAutoScrolled.current = true;
    const y = Math.max(0, ((firstStart - 30) / 60 - startHour) * ROW_HEIGHT);
    // Laisse la grille se mettre en page avant de défiler (web compris).
    const id = setTimeout(() => verticalScrollRef.current?.scrollTo({ y, animated: false }), 0);
    return () => clearTimeout(id);
  }, [firstStart, startHour]);

  return (
    // La mesure se fait sur cette View (dont la largeur suit fidèlement le
    // parent via flexbox), pas sur le ScrollView horizontal juste en dessous
    // — un ScrollView sans style explicite se dimensionne sur son contenu,
    // qui dépendait lui-même de containerWidth : une boucle qui bloquait la
    // grille sur la largeur de repli (trop étroite) dès le premier rendu.
    <View style={styles.card} onLayout={handleLayout}>
      <ScrollView horizontal showsHorizontalScrollIndicator={days.length > MAX_VISIBLE_COLUMNS}>
        <View>
          <View style={styles.headerRow}>
            <View style={styles.corner} />
            {days.map((day) => (
              <View key={toDayKey(day)} style={[styles.dayHeaderCell, { width: dayColumnWidth }]}>
                <Text style={styles.dayHeaderDow}>{formatWeekdayShort(day, locale)}</Text>
                <Text style={styles.dayHeaderNum}>{formatDayNumber(day, locale)}</Text>
              </View>
            ))}
          </View>

          <ScrollView
            ref={verticalScrollRef}
            style={styles.verticalScroll}
            contentContainerStyle={{ paddingBottom: tabBarSpace }}
            nestedScrollEnabled
          >
            <View style={styles.gridRow}>
              <View style={styles.hourColumn}>
                {hours.map((hour) => (
                  <View key={hour} style={[styles.hourCell, { height: ROW_HEIGHT }]}>
                    <Text style={styles.hourLabel}>{hour}h</Text>
                  </View>
                ))}
              </View>

              {days.map((day) => {
                const dayKey = toDayKey(day);
                const events = layoutDayEvents(eventsByDay[dayKey] ?? []);
                return (
                  <View key={dayKey} style={[styles.dayColumn, { width: dayColumnWidth, height: gridHeight }]}>
                    {hours.map((hour, index) => (
                      <View key={hour} style={[styles.gridLine, { top: index * ROW_HEIGHT }]} />
                    ))}
                    {events.map(({ event, start, end, col, ncols }) => {
                      const top = (start / 60 - startHour) * ROW_HEIGHT;
                      const height = Math.max(((end - start) / 60) * ROW_HEIGHT - 2, 22);
                      return (
                        <Tappable
                          key={event.id}
                          onPress={event.onPress}
                          accessibilityRole="button"
                          accessibilityLabel={event.accessibilityLabel ?? event.title}
                          style={[
                            styles.event,
                            {
                              top,
                              height,
                              left: `${(col / ncols) * 100}%`,
                              width: `${100 / ncols}%`,
                              backgroundColor: event.color,
                            },
                            event.hasConflict && styles.eventConflict,
                          ]}
                        >
                          <Text style={[styles.eventTime, { color: readableTextOn(event.color) }]} numberOfLines={1}>
                            {formatTimeOfDay(start, locale)}
                          </Text>
                          <Text style={[styles.eventName, { color: readableTextOn(event.color) }]} numberOfLines={2}>
                            {event.title}
                          </Text>
                          {event.subtitle && (
                            <Text style={[styles.eventTime, { color: readableTextOn(event.color) }]} numberOfLines={1}>
                              {event.subtitle}
                            </Text>
                          )}
                        </Tappable>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  headerRow: { flexDirection: 'row', backgroundColor: colors.textPrimary },
  corner: { width: HOUR_COLUMN_WIDTH },
  dayHeaderCell: {
    paddingVertical: spacing.xs,
    alignItems: 'center',
    borderLeftWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  dayHeaderDow: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryOnDark,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayHeaderNum: { ...typography.bodyMedium, color: colors.surface, fontSize: 14 },
  verticalScroll: { maxHeight: GRID_MAX_HEIGHT },
  gridRow: { flexDirection: 'row' },
  hourColumn: { width: HOUR_COLUMN_WIDTH },
  hourCell: { justifyContent: 'flex-start', alignItems: 'flex-end', paddingRight: 4 },
  hourLabel: { ...typography.caption, fontSize: 11, color: colors.textSecondary, marginTop: -6 },
  dayColumn: { borderLeftWidth: 1, borderColor: colors.border, position: 'relative' },
  gridLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderColor: colors.border },
  event: {
    position: 'absolute',
    borderRadius: radii.sm,
    padding: 4,
    overflow: 'hidden',
  },
  eventConflict: { borderWidth: 2, borderColor: colors.danger },
  eventTime: { ...typography.caption, fontSize: 11, fontWeight: '700' },
  eventName: { ...typography.label, fontSize: 11 },
});
