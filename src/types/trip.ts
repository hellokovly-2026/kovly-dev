// Palette des 10 couleurs standards attribuables à un membre. Dupliquée dans
// firestore.rules (les règles ne peuvent pas importer de code TS) — garder les
// deux listes synchronisées si la palette change.
export const MEMBER_COLORS = [
  '#F94144',
  '#F3722C',
  '#F8961E',
  '#F9C74F',
  '#90BE6D',
  '#43AA8B',
  '#4D908E',
  '#577590',
  '#277DA1',
  '#9C6ADE',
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
  destination: TripDestination | null;
  status: TripStatus;
  createdBy: string;
  createdAt: Date;
}

export interface Member {
  uid: string;
  displayName: string;
  color: MemberColor;
  photoURL: string | null;
  initials: string;
  joinedAt: Date;
}

export interface CreateTripInput {
  name: string;
  startDate: Date;
  endDate: Date;
  destination?: TripDestination | null;
}

export interface JoinTripInput {
  displayName: string;
  color: MemberColor;
  photoURL?: string | null;
  initials: string;
}
