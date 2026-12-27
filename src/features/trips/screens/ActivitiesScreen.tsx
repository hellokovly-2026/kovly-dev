import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronDown, ChevronLeft, ChevronUp, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import EmptyState from '../../../components/EmptyState';
import Tappable from '../../../components/Tappable';
import TripHeader from '../components/TripHeader';
import { groupPlannedMeals } from '../mealSlots';
import { subscribeToMeals } from '../../../repositories/mealRepository';
import type { Meal } from '../../../types/meal';

import { useAuth } from '../../../hooks/useAuth';
import { useStableOrder } from '../../../hooks/useStableOrder';
import type { AppStackParamList, TripTabsParamList } from '../../../navigation/types';
import {
  castVote,
  createActivity,
  subscribeToActivities,
  updateActivitySlot,
} from '../../../repositories/activityRepository';
import { getTrip, getTripMembers, markActivitiesSeen } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type {
  Activity,
  ActivityCategoryId,
  ActivityMomentId,
  ActivitySlot,
  CreateActivityInput,
  VoteValue,
} from '../../../types/activity';
import type { Member, Trip } from '../../../types/trip';
import ActivityCard from '../components/ActivityCard';
import ActivityFilters from '../components/ActivityFilters';
import ActivityForm from '../components/ActivityForm';
import { findConflicts, getUserDisplayName } from '../utils';
import FadeInItem from '../../../components/FadeInItem';
import { animateNextLayout } from '../../../components/animateLayout';
import { useCreateAction } from '../../../navigation/createAction';
import { useTabBarSpace } from '../../../navigation/tabBarSpace';

type SectionId = 'proposed' | 'planned';

type ActivitiesRouteProp = RouteProp<TripTabsParamList, 'Activities'>;
// Typée contre la pile racine (pas la liste des onglets) car cet écran doit
// pouvoir naviguer vers ActivityDetail, qui vit dans la pile parente.
type ActivitiesNavigationProp = NativeStackNavigationProp<AppStackParamList>;

type ScreenMode = 'list' | 'create';

function totalVotes(activity: Activity): number {
  return activity.yesCount + activity.noCount + activity.maybeCount;
}

export default function ActivitiesScreen() {
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  // Bouton + de la barre du bas.
  useCreateAction('Activities', t('activities.proposeButton'), () => setMode('create'));
  const navigation = useNavigation<ActivitiesNavigationProp>();
  const route = useRoute<ActivitiesRouteProp>();
  const { tripId } = route.params;
  const { user } = useAuth();
  const { showToast } = useFeedback();

  const [mode, setMode] = useState<ScreenMode>('list');
  const [activities, setActivities] = useState<Activity[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [membersByUid, setMembersByUid] = useState<Record<string, Member>>({});
  const [previousSeenAt, setPreviousSeenAt] = useState<Date | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ActivityCategoryId | null>(null);
  const [momentFilter, setMomentFilter] = useState<ActivityMomentId | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Set<SectionId>>(new Set());

  // Bornes du voyage, nécessaires pour proposer/planifier un créneau
  // directement depuis les cartes (liste des jours).
  useEffect(() => {
    void getTrip(tripId).then(setTrip);
  }, [tripId]);

  // Temps réel : la liste d'activités est une donnée réellement collaborative
  // (plusieurs membres proposent/votent en même temps) — écouteur fermé à la
  // sortie de l'écran, comme l'exige CLAUDE.md.
  useEffect(() => {
    const unsubscribe = subscribeToActivities(tripId, setActivities);
    // Les repas planifiés servent uniquement à signaler les chevauchements.
    const unsubscribeMeals = subscribeToMeals(tripId, setMeals);
    return () => {
      unsubscribe();
      unsubscribeMeals();
    };
  }, [tripId]);

  // Capture la valeur de activitiesSeenAt AVANT de la mettre à jour, pour
  // pouvoir distinguer les propositions "nouvelles depuis la dernière visite"
  // pendant cette visite-ci. Le marquage "vu" se fait juste après, pour la
  // prochaine fois.
  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    void getTripMembers(tripId).then((members) => {
      if (!isMounted) return;
      setMembersByUid(Object.fromEntries(members.map((member) => [member.uid, member])));
      setPreviousSeenAt(members.find((member) => member.uid === user.uid)?.activitiesSeenAt ?? null);
      void markActivitiesSeen(tripId, user.uid);
    });
    return () => {
      isMounted = false;
    };
  }, [tripId, user]);

  const isNewProposal = useCallback(
    (activity: Activity) =>
      !activity.slot &&
      !!user &&
      activity.proposedBy !== user.uid &&
      (!previousSeenAt || activity.proposedAt > previousSeenAt),
    [previousSeenAt, user]
  );

  // Une activité planifiée quitte "Propositions" pour "Planifiées" — même
  // logique que references/vacances-copains/App.jsx (fonctions Activites).
  const unplannedActivities = useMemo(() => activities.filter((activity) => !activity.slot), [activities]);
  const compareProposals = useCallback(
    (a: Activity, b: Activity) =>
      Number(isNewProposal(b)) - Number(isNewProposal(a)) || totalVotes(b) - totalVotes(a),
    [isNewProposal]
  );
  const proposedActivities = useStableOrder(
    unplannedActivities,
    compareProposals,
    previousSeenAt?.getTime() ?? null
  );

  const plannedActivities = useMemo(() => {
    return activities
      .filter((activity): activity is Activity & { slot: ActivitySlot } => activity.slot !== null)
      .sort((a, b) => {
        if (a.slot.day !== b.slot.day) return a.slot.day < b.slot.day ? -1 : 1;
        return a.slot.startMinutes - b.slot.startMinutes;
      });
  }, [activities]);

  // Chevauchements avec d'autres activités et avec les repas planifiés
  // (créneau Midi/Soir, plage indicative MEAL_PERIOD_TIMES).
  const conflictsByActivityId = useMemo(
    () => findConflicts<{ id: string; name: string; slot: ActivitySlot }>([
      ...plannedActivities,
      ...groupPlannedMeals(meals).map((group) => ({
        id: group.id,
        name: `${t(`meals.periods.${group.period}`)} : ${group.name}`,
        slot: group.slot,
      })),
    ]),
    [plannedActivities, meals, t]
  );

  const matchesFilters = useCallback(
    (activity: Activity) =>
      (categoryFilter === null || activity.category === categoryFilter) &&
      (momentFilter === null || activity.moment === momentFilter),
    [categoryFilter, momentFilter]
  );

  const hasActivities = proposedActivities.length + plannedActivities.length > 0;

  const filteredProposedActivities = useMemo(
    () => proposedActivities.filter(matchesFilters),
    [proposedActivities, matchesFilters]
  );
  const filteredPlannedActivities = useMemo(
    () => plannedActivities.filter(matchesFilters),
    [plannedActivities, matchesFilters]
  );

  function toggleSection(section: SectionId) {
    animateNextLayout();
    setCollapsedSections((current) => {
      const next = new Set(current);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  }

  const handleVote = useCallback(
    (activityId: string, value: VoteValue) => {
      if (!user) return;
      void castVote(tripId, activityId, user.uid, value);
    },
    [tripId, user]
  );

  const handlePlan = useCallback(
    async (activityId: string, slot: ActivitySlot | null) => {
      await updateActivitySlot(tripId, activityId, slot);
      if (slot) showToast(t('toast.activityPlanned'));
    },
    [tripId, showToast, t]
  );

  const handleCreateActivity = useCallback(
    async (input: CreateActivityInput) => {
      if (!user) return;
      const proposedByName = membersByUid[user.uid]?.displayName ?? getUserDisplayName(user);
      await createActivity(tripId, user.uid, proposedByName, input);
      setMode('list');
      showToast(t('toast.activityProposed'));
    },
    [tripId, user, membersByUid, showToast, t]
  );

  const handleOpenDetail = useCallback(
    (activity: Activity) => {
      navigation.navigate('ActivityDetail', { tripId, activityId: activity.id });
    },
    [navigation, tripId]
  );

  if (mode === 'create') {
    return (
      <ActivityForm
        tripStartDate={trip?.startDate ?? new Date()}
        tripEndDate={trip?.endDate ?? new Date()}
        onCancel={() => setMode('list')}
        onSubmit={handleCreateActivity}
      />
    );
  }

  const tripStartDate = trip?.startDate ?? new Date();
  const tripEndDate = trip?.endDate ?? new Date();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TripHeader tripId={tripId} sectionTitle={t('activities.title')} tip="activities" />

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.lg + tabBarSpace }]}>
        {/* Filtrer une liste vide n'a pas de sens : filtres masqués. */}
        {hasActivities && (
          <ActivityFilters
            categoryFilter={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            momentFilter={momentFilter}
            onMomentFilterChange={setMomentFilter}
          />
        )}

        {/* État vide seulement s'il n'y a aucune activité du tout (voir
            MealsScreen). */}
        {!hasActivities && (
          <EmptyState
            message={t('activities.emptyState')}
            actionLabel={t('activities.proposeButton')}
            onAction={() => setMode('create')}
          />
        )}

        {proposedActivities.length > 0 && (
          <Tappable
            onPress={() => toggleSection('proposed')}
            style={styles.sectionHeader}
            accessibilityRole="button"
            accessibilityState={{ expanded: !collapsedSections.has('proposed') }}
          >
            <Text style={styles.sectionTitle}>
              {t('activities.sectionTitle')} · {filteredProposedActivities.length}
            </Text>
            {collapsedSections.has('proposed') ? (
              <ChevronDown size={20} color={colors.textSecondary} />
            ) : (
              <ChevronUp size={20} color={colors.textSecondary} />
            )}
          </Tappable>
        )}

        {proposedActivities.length > 0 && !collapsedSections.has('proposed') && (
          <>
            {filteredProposedActivities.length === 0 && (
              <Text style={styles.emptyText}>{t('activities.emptyFiltered')}</Text>
            )}

            {user &&
              filteredProposedActivities.map((activity, index) => (
                <FadeInItem key={activity.id} index={index}>
                  <ActivityCard
                    tripId={tripId}
                    activity={activity}
                    members={membersByUid}
                    currentUid={user.uid}
                    isNew={isNewProposal(activity)}
                    tripStartDate={tripStartDate}
                    tripEndDate={tripEndDate}
                    onPress={handleOpenDetail}
                    onVote={handleVote}
                    onPlan={handlePlan}
                  />
                </FadeInItem>
              ))}
          </>
        )}

        {plannedActivities.length > 0 && (
          <>
            <Tappable
              onPress={() => toggleSection('planned')}
              style={[styles.sectionHeader, styles.plannedSectionHeader]}
              accessibilityRole="button"
              accessibilityState={{ expanded: !collapsedSections.has('planned') }}
            >
              <Text style={styles.sectionTitle}>
                {t('activities.plannedSectionTitle')} · {filteredPlannedActivities.length}
              </Text>
              {collapsedSections.has('planned') ? (
                <ChevronDown size={20} color={colors.textSecondary} />
              ) : (
                <ChevronUp size={20} color={colors.textSecondary} />
              )}
            </Tappable>

            {!collapsedSections.has('planned') && (
              <>
                {filteredPlannedActivities.length === 0 && (
                  <Text style={styles.emptyText}>{t('activities.emptyFiltered')}</Text>
                )}

                {user &&
                  filteredPlannedActivities.map((activity, index) => (
                    <FadeInItem key={activity.id} index={index}>
                      <ActivityCard
                        tripId={tripId}
                        activity={activity}
                        members={membersByUid}
                        currentUid={user.uid}
                        isNew={false}
                        conflictingActivityNames={(conflictsByActivityId.get(activity.id) ?? []).map((a) => a.name)}
                        tripStartDate={tripStartDate}
                        tripEndDate={tripEndDate}
                        onPress={handleOpenDetail}
                        onVote={handleVote}
                        onPlan={handlePlan}
                      />
                    </FadeInItem>
                  ))}
              </>
            )}
          </>
        )}
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: spacing.xs,
  },
  plannedSectionHeader: { marginTop: spacing.sm },
  sectionTitle: { ...typography.h2, color: colors.textPrimary },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.md },
});
