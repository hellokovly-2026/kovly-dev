import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Onboarding: undefined;
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
};

export type AppStackParamList = {
  Home: undefined;
  CreateTrip: undefined;
  // tripId : prérempli quand le lien d'invitation ouvrira l'app directement.
  JoinTrip: { tripId?: string } | undefined;
  // Héberge TripTabsNavigator (voir TripTabsParamList) — Activités/Planning/
  // Repas/Dépenses vivent désormais dans une barre d'onglets, pas comme
  // écrans de pile séparés.
  // screen / params : onglet à ouvrir (toucher d'une notification).
  TripDetail: { tripId: string } & (NavigatorScreenParams<TripTabsParamList> | object);
  Invite: { tripId: string };
  TripProfile: { tripId: string };
  EditTrip: { tripId: string };
  Lodging: { tripId: string };
  // openAfterSave : premier ajout depuis l'en-tête, la page s'ouvre ensuite.
  EditLodging: { tripId: string; openAfterSave?: boolean };
  ActivityDetail: { tripId: string; activityId: string };
  MealDetail: { tripId: string; mealId: string };
  // Tutoriel revu depuis le menu d'aide de l'accueil.
  Onboarding: undefined;
  NotificationSettings: undefined;
};

// Onglets affichés une fois "dans" un voyage. "Courses" ira dans l'onglet
// Repas plus tard plutôt que d'être un onglet à part entière.
export type TripTabsParamList = {
  Activities: { tripId: string };
  Planning: { tripId: string };
  // view : ouvre directement le côté Courses.
  Meals: { tripId: string; view?: 'courses' };
  Expenses: { tripId: string };
};
