import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { castMealVote, subscribeToMeal, subscribeToMeals, updateMeal } from '../../../repositories/mealRepository';
import { getTrip, getTripMembers } from '../../../repositories/tripRepository';
import { colors } from '../../../theme';
import type { CreateMealInput, Meal, MealVoteValue } from '../../../types/meal';
import type { Member, Trip } from '../../../types/trip';
import MealForm from '../components/MealForm';

type MealDetailRouteProp = RouteProp<AppStackParamList, 'MealDetail'>;
type MealDetailNavigationProp = NativeStackNavigationProp<AppStackParamList>;

// Même principe que ActivityDetailScreen : pas de vue lecture séparée, on
// arrive directement en édition, et un retour avec des modifications non
// enregistrées déclenche une confirmation.
export default function MealDetailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<MealDetailNavigationProp>();
  const route = useRoute<MealDetailRouteProp>();
  const { tripId, mealId } = route.params;
  const { user } = useAuth();

  const [meal, setMeal] = useState<Meal | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [otherMeals, setOtherMeals] = useState<Meal[]>([]);

  const isDirtyRef = useRef(false);
  const pendingValuesRef = useRef<CreateMealInput | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToMeal(tripId, mealId, setMeal);
    return unsubscribe;
  }, [tripId, mealId]);

  useEffect(() => {
    const unsubscribe = subscribeToMeals(tripId, setOtherMeals);
    return unsubscribe;
  }, [tripId]);

  useEffect(() => {
    void getTrip(tripId).then(setTrip);
    void getTripMembers(tripId).then(setMembers);
  }, [tripId]);

  const existingIngredientNames = otherMeals.flatMap((m) => m.ingredients.map((ingredient) => ingredient.name));

  const handleVote = useCallback(
    (voteMealId: string, value: MealVoteValue) => {
      if (!user) return;
      void castMealVote(tripId, voteMealId, user.uid, value);
    },
    [tripId, user]
  );

  const handleDirtyChange = useCallback((isDirty: boolean, values: CreateMealInput) => {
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
            void updateMeal(tripId, mealId, values).then(() => {
              navigation.dispatch(e.data.action);
            });
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation, tripId, mealId, t]);

  const handleUpdate = useCallback(
    async (input: CreateMealInput) => {
      await updateMeal(tripId, mealId, input);
      isDirtyRef.current = false;
      navigation.goBack();
    },
    [tripId, mealId, navigation]
  );

  if (!meal) {
    return <SafeAreaView style={styles.container} edges={['top', 'bottom']} />;
  }

  return (
    <View style={styles.container}>
      <MealForm
        tripStartDate={trip?.startDate ?? new Date()}
        tripEndDate={trip?.endDate ?? new Date()}
        members={members}
        existingIngredientNames={existingIngredientNames}
        initial={meal}
        onCancel={() => navigation.goBack()}
        onSubmit={handleUpdate}
        onDirtyChange={handleDirtyChange}
        tripId={tripId}
        currentUid={user?.uid}
        onVote={handleVote}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
