import type { TripMealBound } from './meal';

// Palette des 10 couleurs standards attribuables à un membre — identité
// visuelle "vacances/jaune" reprise de references/vacances-copains/App.jsx
// (const PALETTE). Dupliquée dans firestore.rules (les règles ne peuvent pas
// importer de code TS) — garder les deux listes synchronisées si elle change.
export const MEMBER_COLORS = [
  '#E4572E',
  '#2FA69A',
  '#3B6EA5',
  '#C9A227',
  '#8E5AA8',
  '#D6336C',
  '#1E8A73',
  '#E8833A',
  '#5C6BC0',
  '#B0413E',
] as const;

export type MemberColor = (typeof MEMBER_COLORS)[number];

export type TripStatus = 'active' | 'archived';

export interface TripDestination {
  name: string;
  lat: number;
  lng: number;
  country: string;
}

export interface Trip {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  destinations: TripDestination[];
  status: TripStatus;
  createdBy: string;
  createdAt: Date;
  // Lien vers le Tricount (ou équivalent) du groupe : Kovly ne gère pas les
  // dépenses lui-même, il garde juste le lien à portée de main.
  expensesLink: string | null;
  // Premier et dernier repas comptés : on arrive souvent pour le dîner et on
  // repart après le déjeuner. Les voyages créés avant cette option comptent
  // tous les repas (midi le premier jour, soir le dernier).
  firstMealPeriod: TripMealBound;
  lastMealPeriod: TripMealBound;
}

export interface Member {
  uid: string;
  displayName: string;
  color: MemberColor;
  photoURL: string | null;
  initials: string;
  joinedAt: Date;
  // Dernière visite de l'écran Activités par ce membre — sert à distinguer
  // les propositions "nouvelles depuis la dernière connexion". null tant que
  // le membre n'a jamais ouvert l'écran.
  activitiesSeenAt: Date | null;
  // Créneaux de repas où le participant est présent ("2026-07-21_midi"…),
  // ou null s'il est là tout le séjour. Voir features/trips/presence.ts.
  presence: string[] | null;
}

export interface CreateTripInput {
  name: string;
  startDate: Date;
  endDate: Date;
  destinations?: TripDestination[];
  firstMealPeriod: TripMealBound;
  lastMealPeriod: TripMealBound;
}

export interface JoinTripInput {
  displayName: string;
  color: MemberColor;
  photoURL?: string | null;
  initials: string;
  presence: string[] | null;
}
