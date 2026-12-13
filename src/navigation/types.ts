export type AuthStackParamList = {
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
  TripDetail: { tripId: string };
  Invite: { tripId: string };
  TripProfile: { tripId: string };
  EditTrip: { tripId: string };
  ActivityDetail: { tripId: string; activityId: string };
  MealDetail: { tripId: string; mealId: string };
};

// Onglets affichés une fois "dans" un voyage. "Courses" ira dans l'onglet
// Repas plus tard plutôt que d'être un onglet à part entière.
export type TripTabsParamList = {
  Activities: { tripId: string };
  Planning: { tripId: string };
  Meals: { tripId: string };
  Expenses: { tripId: string };
};
