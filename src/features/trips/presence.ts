import { MEAL_PERIODS, type MealPeriodId, type TripMealBound } from '../../types/meal';
import type { Member, Trip } from '../../types/trip';
import { getTripDays, toDayKey } from './utils';

// Ce qu'il faut d'un voyage pour savoir quels repas il compte.
export type TripMealBounds = Pick<Trip, 'startDate' | 'endDate' | 'firstMealPeriod' | 'lastMealPeriod'>;

// Le premier jour ne compte qu'à partir de firstMealPeriod (arrivée pour le
// dîner → pas de déjeuner ; 'aucun' → aucun repas ce jour-là), le dernier
// jusqu'à lastMealPeriod (départ après le déjeuner → pas de dîner ; 'aucun'
// → départ le matin).
export function isMealInTrip(trip: TripMealBounds, day: string, period: MealPeriodId): boolean {
  const index = MEAL_PERIODS.indexOf(period);
  if (day === toDayKey(trip.startDate)) {
    if (trip.firstMealPeriod === 'aucun' || index < MEAL_PERIODS.indexOf(trip.firstMealPeriod)) return false;
  }
  if (day === toDayKey(trip.endDate)) {
    if (trip.lastMealPeriod === 'aucun' || index > MEAL_PERIODS.indexOf(trip.lastMealPeriod)) return false;
  }
  return true;
}

export interface MealSlotRef {
  day: Date;
  period: MealPeriodId;
}

// Tous les repas compris dans le voyage, dans l'ordre.
export function tripMealSlots(trip: TripMealBounds): MealSlotRef[] {
  return getTripDays(trip.startDate, trip.endDate).flatMap((day) =>
    MEAL_PERIODS.filter((period) => isMealInTrip(trip, toDayKey(day), period)).map((period) => ({ day, period }))
  );
}

// Si les dates changent et que plus aucun repas n'est compté (ex. voyage
// ramené à un seul jour avec "arrivée après le dîner"), on repart sur
// tous les repas plutôt que d'enregistrer un voyage sans repas.
export function sanitizeMealBounds(trip: TripMealBounds): { firstMealPeriod: TripMealBound; lastMealPeriod: TripMealBound } {
  if (tripMealSlots(trip).length > 0) return { firstMealPeriod: trip.firstMealPeriod, lastMealPeriod: trip.lastMealPeriod };
  return { firstMealPeriod: 'midi', lastMealPeriod: 'soir' };
}

// Jours de présence d'un participant, au grain du repas : une clé par
// créneau "jour + Midi/Soir" où il est là. `null` = tout le séjour (valeur
// par défaut, y compris pour les participants inscrits avant cette option).
export function presenceKey(day: string, period: MealPeriodId): string {
  return `${day}_${period}`;
}

export function allPresenceKeys(trip: TripMealBounds): string[] {
  return tripMealSlots(trip).map(({ day, period }) => presenceKey(toDayKey(day), period));
}

export function isMemberPresent(member: Pick<Member, 'presence'>, day: string, period: MealPeriodId): boolean {
  return member.presence === null || member.presence.includes(presenceKey(day, period));
}

export function presentMembers<T extends Pick<Member, 'presence'>>(members: T[], day: string, period: MealPeriodId): T[] {
  return members.filter((member) => isMemberPresent(member, day, period));
}

// Ramène une sélection complète à `null` ("tout le séjour"), pour que le
// participant reste présent si les dates du voyage changent plus tard.
export function normalizePresence(keys: string[] | null, trip: TripMealBounds): string[] | null {
  if (keys === null) return null;
  const all = allPresenceKeys(trip);
  const selected = new Set(keys);
  if (all.every((key) => selected.has(key))) return null;
  return all.filter((key) => selected.has(key));
}
