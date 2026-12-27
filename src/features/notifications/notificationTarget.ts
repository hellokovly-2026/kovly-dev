import type { AppStackParamList } from '../../navigation/types';

type TargetRoute = {
  [Name in 'TripDetail' | 'MealDetail' | 'ActivityDetail']: { name: Name; params: AppStackParamList[Name] };
}['TripDetail' | 'MealDetail' | 'ActivityDetail'];

// Écrans à ouvrir, de bas en haut, pour le contenu d'une notification (voir
// data dans functions/src/notifications/plan.ts) : « Retour » ramène ainsi
// au Moment. Contenu inconnu (version plus récente du serveur) : le Moment.
export function notificationRoutes(data: Record<string, unknown>): TargetRoute[] {
  const { tripId, target, id } = data;
  if (typeof tripId !== 'string' || !tripId) return [];
  const tab = (screen: 'Activities' | 'Meals' | 'Planning', view?: 'courses'): TargetRoute => ({
    name: 'TripDetail',
    params:
      screen === 'Meals'
        ? { tripId, screen, params: { tripId, view } }
        : { tripId, screen, params: { tripId } },
  });
  if (target === 'meal' && typeof id === 'string') {
    return [tab('Meals'), { name: 'MealDetail', params: { tripId, mealId: id } }];
  }
  if (target === 'activity' && typeof id === 'string') {
    return [tab('Activities'), { name: 'ActivityDetail', params: { tripId, activityId: id } }];
  }
  if (target === 'Shopping') return [tab('Meals', 'courses')];
  if (target === 'Meals' || target === 'Planning') return [tab(target)];
  return [tab('Activities')];
}
