import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { castMealVote, deleteMeal, subscribeToMeal, subscribeToMeals, updateMeal } from '../../../repositories/mealRepository';
import { getTrip, getTripMembers } from '../../../repositories/tripRepository';
import { colors } from '../../../theme';
import type { CreateMealInput, Meal, MealVoteValue } from '../../../types/meal';
import type { Member, Trip } from '../../../types/trip';
import MealForm from '../components/MealForm';
import { buildIngredientDishes } from '../recipeImport';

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
  const { ask, confirm, showToast } = useFeedback();

  const [meal, setMeal] = useState<Meal | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [otherMeals, setOtherMeals] = useState<Meal[]>([]);

  const isDirtyRef = useRef(false);
  const pendingValuesRef = useRef<CreateMealInput | null>(null);

  // Le repas tel qu'il était à l'ouverture du formulaire : l'enregistrement
  // n'écrit que ce qui a changé depuis (voir updateMeal), pour ne pas
  // effacer ce qu'un autre membre a modifié entre-temps.
  const baseMealRef = useRef<Meal | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToMeal(tripId, mealId, (next) => {
      if (!baseMealRef.current) baseMealRef.current = next;
      setMeal(next);
    });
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
  const existingIngredientDishes = buildIngredientDishes(otherMeals, mealId);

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

      void ask<'discard' | 'save'>({
        title: t('activities.unsavedChangesTitle'),
        message: t('activities.unsavedChangesMessage'),
        actions: [
          { label: t('meals.saveButton'), value: 'save' },
          { label: t('activities.discardChanges'), value: 'discard', style: 'destructive' },
          { label: t('common.keepEditing'), value: null as never, style: 'cancel' },
        ],
      }).then(async (choice) => {
        if (choice === 'discard') {
          navigation.dispatch(e.data.action);
        } else if (choice === 'save') {
          const values = pendingValuesRef.current;
          if (values) {
            await updateMeal(tripId, mealId, values, baseMealRef.current);
            showToast(t('toast.mealSaved'));
          }
          navigation.dispatch(e.data.action);
        }
      });
    });
    return unsubscribe;
  }, [navigation, tripId, mealId, t, ask, showToast]);

  const handleUpdate = useCallback(
    async (input: CreateMealInput) => {
      await updateMeal(tripId, mealId, input, baseMealRef.current);
      isDirtyRef.current = false;
      navigation.goBack();
      showToast(t('toast.mealSaved'));
    },
    [tripId, mealId, navigation, showToast, t]
  );

  const recipePhotoUrl = meal?.recipePhotoUrl ?? null;
  const handleDelete = useCallback(async () => {
    const ok = await confirm({
      title: t('meals.deleteConfirmTitle'),
      message: t('meals.deleteConfirmMessage'),
      confirmLabel: t('meals.deleteButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    isDirtyRef.current = false;
    navigation.goBack();
    try {
      await deleteMeal(tripId, mealId, recipePhotoUrl);
      showToast(t('toast.mealDeleted'));
    } catch {
      showToast(t('toast.error'), 'error');
    }
  }, [confirm, t, navigation, tripId, mealId, recipePhotoUrl, showToast]);

  if (!meal) {
    return <SafeAreaView style={styles.container} edges={['top', 'bottom']} />;
  }

  return (
    <View style={styles.container}>
      <MealForm
        trip={trip ?? { startDate: new Date(), endDate: new Date(), firstMealPeriod: 'midi', lastMealPeriod: 'soir' }}
        members={members}
        existingIngredientNames={existingIngredientNames}
        existingIngredientDishes={existingIngredientDishes}
        initial={meal}
        onCancel={() => navigation.goBack()}
        onSubmit={handleUpdate}
        onDirtyChange={handleDirtyChange}
        onDelete={() => void handleDelete()}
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
