import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Check, ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import TripProfileButton from '../components/TripProfileButton';
import { groupPlannedMeals } from '../mealSlots';
import { presentMembers } from '../presence';

import type { AppStackParamList, TripTabsParamList } from '../../../navigation/types';
import { subscribeToActivities } from '../../../repositories/activityRepository';
import { subscribeToMeals } from '../../../repositories/mealRepository';
import { getTrip, subscribeToTripMembers } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type Activity, type ActivitySlot } from '../../../types/activity';
import { MEAL_COLOR, MEAL_PERIOD_TIMES, type Meal, type MealPeriodId } from '../../../types/meal';
import type { Member, Trip } from '../../../types/trip';
import DayStrip from '../components/DayStrip';
import PlanningActivityCard from '../components/PlanningActivityCard';
import PlanningMealCard from '../components/PlanningMealCard';
import WeekCalendar, { type CalendarEvent } from '../components/WeekCalendar';
import { findConflicts, getTripDays, toDayKey } from '../utils';

type PlanningRouteProp = RouteProp<TripTabsParamList, 'Planning'>;
// Typée contre la pile racine (pas la liste des onglets) car cet écran doit
// pouvoir naviguer vers ActivityDetail/MealDetail, qui vivent dans la pile
// parente.
type PlanningNavigationProp = NativeStackNavigationProp<AppStackParamList>;

type ViewMode = 'day' | 'week';
type PlannedActivity = Activity & { slot: ActivitySlot };

// Un élément du planning d'un jour : une activité, ou un créneau de repas
// (Midi/Soir) qui regroupe tous les plats planifiés sur ce créneau.
type PlanningEntry =
  | { kind: 'activity'; key: string; start: number; activity: PlannedActivity }
  | { kind: 'meals'; key: string; start: number; period: MealPeriodId; day: string; meals: Meal[] };

// Onglet Planning inspiré de references/vacances-copains/App.jsx (fonction
// Planning) : bascule Jour/Semaine. Contrairement à la référence, Planning
// et Repas fusionnent (décision du BACKLOG) : les repas planifiés depuis
// l'onglet Repas s'affichent ici avec les activités, et deux puces
// "Activités" / "Repas" permettent de n'afficher que l'un ou l'autre.
export default function PlanningScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<PlanningNavigationProp>();
  const route = useRoute<PlanningRouteProp>();
  const { tripId } = route.params;

  const [mode, setMode] = useState<ViewMode>('day');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedDay, setSelectedDay] = useState('');
  const [showActivities, setShowActivities] = useState(true);
  const [showMeals, setShowMeals] = useState(true);

  useEffect(() => {
    void getTrip(tripId).then(setTrip);
  }, [tripId]);

  // Temps réel : une activité ou un repas planifié/déplanifié ou modifié
  // depuis un autre onglet (ou par un autre membre) doit se refléter ici.
  useEffect(() => subscribeToActivities(tripId, setActivities), [tripId]);
  useEffect(() => subscribeToMeals(tripId, setMeals), [tripId]);
  useEffect(() => subscribeToTripMembers(tripId, setMembers), [tripId]);

  const mealSlots = useMemo(() => groupPlannedMeals(meals), [meals]);

  // Chevauchements activité/activité et activité/repas, calculés sur tout le
  // planning (indépendamment des puces d'affichage) : clé d'entrée -> noms.
  const conflictNamesByKey = useMemo(() => {
    const items = [
      ...activities
        .filter((activity) => activity.slot)
        .map((activity) => ({ id: `activity-${activity.id}`, name: activity.name, slot: activity.slot as ActivitySlot })),
      ...mealSlots.map((group) => ({ id: group.id, name: group.name, slot: group.slot })),
    ];
    const names = new Map<string, string[]>();
    findConflicts(items).forEach((others, key) => names.set(key, others.map((other) => other.name)));
    return names;
  }, [activities, mealSlots]);

  const tripDays = useMemo(() => (trip ? getTripDays(trip.startDate, trip.endDate) : []), [trip]);

  // Sélectionne aujourd'hui par défaut si le voyage est en cours, sinon le
  // premier jour du voyage.
  useEffect(() => {
    if (tripDays.length === 0 || selectedDay) return;
    const todayKey = toDayKey(new Date());
    const withinTrip = tripDays.some((day) => toDayKey(day) === todayKey);
    setSelectedDay(withinTrip ? todayKey : toDayKey(tripDays[0]));
  }, [tripDays, selectedDay]);

  const entriesByDay = useMemo(() => {
    const grouped: Record<string, PlanningEntry[]> = {};

    if (showActivities) {
      activities.forEach((activity) => {
        if (!activity.slot) return;
        (grouped[activity.slot.day] ??= []).push({
          kind: 'activity',
          key: `activity-${activity.id}`,
          start: activity.slot.startMinutes,
          activity: activity as PlannedActivity,
        });
      });
    }

    if (showMeals) {
      mealSlots.forEach((group) => {
        (grouped[group.day] ??= []).push({
          kind: 'meals',
          key: group.id,
          start: MEAL_PERIOD_TIMES[group.period].startMinutes,
          period: group.period,
          day: group.day,
          meals: group.meals,
        });
      });
    }

    Object.values(grouped).forEach((entries) => entries.sort((a, b) => a.start - b.start));
    return grouped;
  }, [activities, mealSlots, showActivities, showMeals]);

  const dotsByDay = useMemo(() => {
    const dots: Record<string, string[]> = {};
    Object.entries(entriesByDay).forEach(([dayKey, entries]) => {
      dots[dayKey] = entries.map((entry) =>
        entry.kind === 'meals'
          ? MEAL_COLOR
          : (ACTIVITY_CATEGORIES.find((c) => c.id === entry.activity.category) ?? ACTIVITY_CATEGORIES[0]).color
      );
    });
    return dots;
  }, [entriesByDay]);

  function openActivity(activity: Activity) {
    navigation.navigate('ActivityDetail', { tripId, activityId: activity.id });
  }

  function openMeal(meal: Meal) {
    navigation.navigate('MealDetail', { tripId, mealId: meal.id });
  }

  const eventsByDay = useMemo(() => {
    const events: Record<string, CalendarEvent[]> = {};
    Object.entries(entriesByDay).forEach(([dayKey, entries]) => {
      events[dayKey] = entries.map((entry): CalendarEvent => {
        if (entry.kind === 'activity') {
          const category = ACTIVITY_CATEGORIES.find((c) => c.id === entry.activity.category) ?? ACTIVITY_CATEGORIES[0];
          return {
            id: entry.key,
            start: entry.activity.slot.startMinutes,
            end: entry.activity.slot.endMinutes,
            color: category.color,
            title: entry.activity.name,
            onPress: () => openActivity(entry.activity),
            hasConflict: conflictNamesByKey.has(entry.key),
          };
        }
        const times = MEAL_PERIOD_TIMES[entry.period];
        return {
          id: entry.key,
          start: times.startMinutes,
          end: times.endMinutes,
          color: MEAL_COLOR,
          title: entry.meals.map((meal) => meal.title).join(', '),
          hasConflict: conflictNamesByKey.has(entry.key),
          // Un seul plat : on ouvre sa fiche. Plusieurs : on bascule sur la
          // vue Jour de ce jour-là, où chaque plat est listé et ouvrable.
          onPress: () => {
            if (entry.meals.length === 1) {
              openMeal(entry.meals[0]);
            } else {
              setSelectedDay(dayKey);
              setMode('day');
            }
          },
        };
      });
    });
    return events;
    // openActivity/openMeal ne dépendent que de tripId et navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entriesByDay, conflictNamesByKey]);

  const selectedDayEntries = entriesByDay[selectedDay] ?? [];

  // Au moins un des deux types reste affiché : désactiver le dernier n'aurait
  // aucun sens (écran vide sans explication).
  function toggleActivities() {
    if (showActivities && !showMeals) return;
    setShowActivities((value) => !value);
  }
  function toggleMeals() {
    if (showMeals && !showActivities) return;
    setShowMeals((value) => !value);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Tappable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </Tappable>
        <Text style={styles.headerTitle}>{t('screens.planning')}</Text>
        <TripProfileButton tripId={tripId} />
      </View>

      <View style={styles.segmentRow}>
        <Tappable
          onPress={() => setMode('day')}
          style={[styles.segmentButton, mode === 'day' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'day' }}
        >
          <Text style={[styles.segmentText, mode === 'day' && styles.segmentTextSelected]}>
            {t('planning.dayView')}
          </Text>
        </Tappable>
        <Tappable
          onPress={() => setMode('week')}
          style={[styles.segmentButton, mode === 'week' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'week' }}
        >
          <Text style={[styles.segmentText, mode === 'week' && styles.segmentTextSelected]}>
            {t('planning.weekView')}
          </Text>
        </Tappable>
      </View>

      <View style={styles.toggleRow}>
        <ToggleChip
          label={t('planning.showActivities')}
          color={colors.textPrimary}
          isOn={showActivities}
          onPress={toggleActivities}
        />
        <ToggleChip label={t('planning.showMeals')} color={MEAL_COLOR} isOn={showMeals} onPress={toggleMeals} />
      </View>

      {mode === 'day' ? (
        <ScrollView contentContainerStyle={styles.dayScrollContent}>
          <DayStrip
            days={tripDays}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            locale={i18n.language}
            dotsByDay={dotsByDay}
          />

          {selectedDayEntries.length === 0 ? (
            <Text style={styles.emptyText}>{t('planning.emptyDay')}</Text>
          ) : (
            selectedDayEntries.map((entry) =>
              entry.kind === 'activity' ? (
                <PlanningActivityCard
                  key={entry.key}
                  activity={entry.activity}
                  onPress={openActivity}
                  conflictNames={conflictNamesByKey.get(entry.key)}
                />
              ) : (
                <PlanningMealCard
                  key={entry.key}
                  period={entry.period}
                  meals={entry.meals}
                  onOpenMeal={openMeal}
                  presentCount={members.length > 0 ? presentMembers(members, entry.day, entry.period).length : null}
                  conflictNames={conflictNamesByKey.get(entry.key)}
                />
              )
            )
          )}
        </ScrollView>
      ) : (
        <View style={styles.weekContainer}>
          {tripDays.length > 0 && <WeekCalendar days={tripDays} eventsByDay={eventsByDay} locale={i18n.language} />}
        </View>
      )}
    </SafeAreaView>
  );
}

interface ToggleChipProps {
  label: string;
  color: string;
  isOn: boolean;
  onPress: () => void;
}

// Puce à cocher (filter chip Material 3) : coche + fond teinté quand elle
// est active, contour simple sinon.
function ToggleChip({ label, color, isOn, onPress }: ToggleChipProps) {
  return (
    <Tappable
      onPress={onPress}
      style={[styles.toggleChip, isOn && { backgroundColor: `${color}1F`, borderColor: color }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isOn }}
      accessibilityLabel={label}
    >
      {isOn ? <Check size={14} color={color} strokeWidth={2.5} /> : <View style={[styles.toggleDot, { backgroundColor: color }]} />}
      <Text style={[styles.toggleText, isOn && { color: colors.textPrimary }]}>{label}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary },
  segmentRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: 3,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  segmentButton: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.full },
  segmentButtonSelected: { backgroundColor: colors.surface, shadowColor: colors.shadow, shadowOpacity: 0.1, shadowRadius: 6 },
  segmentText: { ...typography.bodyMedium, color: colors.textSecondary },
  segmentTextSelected: { color: colors.textPrimary },
  toggleRow: { flexDirection: 'row', gap: spacing.xs, marginHorizontal: spacing.lg, marginBottom: spacing.xs },
  toggleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toggleDot: { width: 8, height: 8, borderRadius: 4 },
  toggleText: { ...typography.caption, fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  dayScrollContent: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg },
  weekContainer: { flex: 1, paddingHorizontal: spacing.lg },
});
