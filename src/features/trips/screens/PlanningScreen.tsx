import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { AppStackParamList, TripTabsParamList } from '../../../navigation/types';
import { subscribeToActivities } from '../../../repositories/activityRepository';
import { getTrip } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type Activity } from '../../../types/activity';
import type { Trip } from '../../../types/trip';
import DayStrip from '../components/DayStrip';
import PlanningActivityCard from '../components/PlanningActivityCard';
import WeekCalendar from '../components/WeekCalendar';
import { getTripDays, toDayKey } from '../utils';

type PlanningRouteProp = RouteProp<TripTabsParamList, 'Planning'>;
// Typée contre la pile racine (pas la liste des onglets) car cet écran doit
// pouvoir naviguer vers ActivityDetail, qui vit dans la pile parente.
type PlanningNavigationProp = NativeStackNavigationProp<AppStackParamList>;

type ViewMode = 'day' | 'week';

// Onglet Planning inspiré de references/vacances-copains/App.jsx (fonction
// Planning) : bascule Jour/Semaine, alimentée par les activités planifiées
// depuis l'onglet Activités (slot != null). Le filtre "+ repas" mentionné
// pour plus tard n'a pas de sens tant que la fonctionnalité Repas n'existe
// pas — à ajouter quand elle sera là.
export default function PlanningScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<PlanningNavigationProp>();
  const route = useRoute<PlanningRouteProp>();
  const { tripId } = route.params;

  const [mode, setMode] = useState<ViewMode>('day');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedDay, setSelectedDay] = useState('');

  useEffect(() => {
    void getTrip(tripId).then(setTrip);
  }, [tripId]);

  // Temps réel : une activité planifiée/déplanifiée ou modifiée depuis
  // Activités ou depuis ce même écran doit se refléter immédiatement.
  useEffect(() => {
    const unsubscribe = subscribeToActivities(tripId, setActivities);
    return unsubscribe;
  }, [tripId]);

  const tripDays = useMemo(() => (trip ? getTripDays(trip.startDate, trip.endDate) : []), [trip]);

  // Sélectionne aujourd'hui par défaut si le voyage est en cours, sinon le
  // premier jour du voyage.
  useEffect(() => {
    if (tripDays.length === 0 || selectedDay) return;
    const todayKey = toDayKey(new Date());
    const withinTrip = tripDays.some((day) => toDayKey(day) === todayKey);
    setSelectedDay(withinTrip ? todayKey : toDayKey(tripDays[0]));
  }, [tripDays, selectedDay]);

  const plannedActivities = useMemo(() => activities.filter((activity) => activity.slot !== null), [activities]);

  const activitiesByDay = useMemo(() => {
    const grouped: Record<string, Activity[]> = {};
    plannedActivities.forEach((activity) => {
      const dayKey = activity.slot!.day;
      (grouped[dayKey] ??= []).push(activity);
    });
    return grouped;
  }, [plannedActivities]);

  const dotsByDay = useMemo(() => {
    const dots: Record<string, string[]> = {};
    Object.entries(activitiesByDay).forEach(([dayKey, dayActivities]) => {
      dots[dayKey] = dayActivities.map(
        (activity) => (ACTIVITY_CATEGORIES.find((c) => c.id === activity.category) ?? ACTIVITY_CATEGORIES[0]).color
      );
    });
    return dots;
  }, [activitiesByDay]);

  const selectedDayActivities = useMemo(() => {
    return [...(activitiesByDay[selectedDay] ?? [])].sort((a, b) => a.slot!.startMinutes - b.slot!.startMinutes);
  }, [activitiesByDay, selectedDay]);

  function handleOpenActivity(activity: Activity) {
    navigation.navigate('ActivityDetail', { tripId, activityId: activity.id });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>{t('screens.planning')}</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setMode('day')}
          style={[styles.segmentButton, mode === 'day' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'day' }}
        >
          <Text style={[styles.segmentText, mode === 'day' && styles.segmentTextSelected]}>
            {t('planning.dayView')}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setMode('week')}
          style={[styles.segmentButton, mode === 'week' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: mode === 'week' }}
        >
          <Text style={[styles.segmentText, mode === 'week' && styles.segmentTextSelected]}>
            {t('planning.weekView')}
          </Text>
        </Pressable>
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

          {selectedDayActivities.length === 0 ? (
            <Text style={styles.emptyText}>{t('planning.emptyDay')}</Text>
          ) : (
            selectedDayActivities.map((activity) => (
              <PlanningActivityCard
                key={activity.id}
                activity={activity as Activity & { slot: NonNullable<Activity['slot']> }}
                onPress={handleOpenActivity}
              />
            ))
          )}
        </ScrollView>
      ) : (
        <View style={styles.weekContainer}>
          {tripDays.length > 0 && (
            <WeekCalendar
              days={tripDays}
              activitiesByDay={activitiesByDay}
              onOpen={handleOpenActivity}
              locale={i18n.language}
            />
          )}
        </View>
      )}
    </SafeAreaView>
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
  segmentButtonSelected: { backgroundColor: colors.surface, shadowColor: '#22304A', shadowOpacity: 0.1, shadowRadius: 6 },
  segmentText: { ...typography.bodyMedium, color: colors.textSecondary },
  segmentTextSelected: { color: colors.textPrimary },
  dayScrollContent: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg },
  weekContainer: { flex: 1, paddingHorizontal: spacing.lg },
});
