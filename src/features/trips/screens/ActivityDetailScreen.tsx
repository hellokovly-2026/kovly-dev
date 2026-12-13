import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import {
  castVote,
  subscribeToActivity,
  updateActivity,
  updateActivityParticipants,
} from '../../../repositories/activityRepository';
import { getTrip, getTripMembers } from '../../../repositories/tripRepository';
import { colors } from '../../../theme';
import type { Activity, CreateActivityInput, VoteValue } from '../../../types/activity';
import type { Member, Trip } from '../../../types/trip';
import ActivityForm from '../components/ActivityForm';

type ActivityDetailRouteProp = RouteProp<AppStackParamList, 'ActivityDetail'>;
type ActivityDetailNavigationProp = NativeStackNavigationProp<AppStackParamList, 'ActivityDetail'>;

// Pas de vue "lecture" séparée : cliquer sur une activité amène directement
// en édition (formulaire préempli). Un retour sans modification ne fait
// rien de spécial ; un retour AVEC des modifications non enregistrées
// déclenche une confirmation (voir le listener 'beforeRemove' ci-dessous,
// qui intercepte aussi bien le bouton retour du formulaire que le geste de
// swipe iOS ou le bouton retour matériel Android).
export default function ActivityDetailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ActivityDetailNavigationProp>();
  const route = useRoute<ActivityDetailRouteProp>();
  const { tripId, activityId } = route.params;
  const { user } = useAuth();

  const [activity, setActivity] = useState<Activity | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);

  const isDirtyRef = useRef(false);
  const pendingValuesRef = useRef<CreateActivityInput | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToActivity(tripId, activityId, setActivity);
    return unsubscribe;
  }, [tripId, activityId]);

  useEffect(() => {
    void getTrip(tripId).then(setTrip);
    void getTripMembers(tripId).then(setMembers);
  }, [tripId]);

  const membersByUid = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m])), [members]);

  const handleVote = useCallback(
    (voteActivityId: string, value: VoteValue) => {
      if (!user) return;
      void castVote(tripId, voteActivityId, user.uid, value);
    },
    [tripId, user]
  );

  const handleParticipantsChange = useCallback(
    (participantsActivityId: string, participants: string[]) => {
      void updateActivityParticipants(tripId, participantsActivityId, participants);
    },
    [tripId]
  );

  const handleDirtyChange = useCallback((isDirty: boolean, values: CreateActivityInput) => {
    isDirtyRef.current = isDirty;
    pendingValuesRef.current = values;
  }, []);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isDirtyRef.current) return;
      e.preventDefault();

      Alert.alert(t('activities.unsavedChangesTitle'), t('activities.unsavedChangesMessage'), [
        {
          text: t('activities.discardChanges'),
          style: 'destructive',
          onPress: () => navigation.dispatch(e.data.action),
        },
        {
          text: t('activities.saveButton'),
          style: 'default',
          onPress: () => {
            const values = pendingValuesRef.current;
            if (!values) {
              navigation.dispatch(e.data.action);
              return;
            }
            void updateActivity(tripId, activityId, values).then(() => {
              navigation.dispatch(e.data.action);
            });
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation, tripId, activityId, t]);

  const handleUpdate = useCallback(
    async (input: CreateActivityInput) => {
      await updateActivity(tripId, activityId, input);
      isDirtyRef.current = false;
      navigation.goBack();
    },
    [tripId, activityId, navigation]
  );

  if (!activity) {
    return <SafeAreaView style={styles.container} edges={['top', 'bottom']} />;
  }

  return (
    <View style={styles.container}>
      <ActivityForm
        tripStartDate={trip?.startDate ?? new Date()}
        tripEndDate={trip?.endDate ?? new Date()}
        initial={activity}
        onCancel={() => navigation.goBack()}
        onSubmit={handleUpdate}
        onDirtyChange={handleDirtyChange}
        tripId={tripId}
        members={membersByUid}
        currentUid={user?.uid}
        onVote={handleVote}
        onParticipantsChange={handleParticipantsChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
