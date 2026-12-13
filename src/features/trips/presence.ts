import { MEAL_PERIODS, type MealPeriodId } from '../../types/meal';
import type { Member } from '../../types/trip';
import { toDayKey } from './utils';

// Jours de présence d'un participant, au grain du repas : une clé par
// créneau "jour + Midi/Soir" où il est là. `null` = tout le séjour (valeur
// par défaut, y compris pour les participants inscrits avant cette option).
export function presenceKey(day: string, period: MealPeriodId): string {
  return `${day}_${period}`;
}

export function allPresenceKeys(days: Date[]): string[] {
  return days.flatMap((day) => MEAL_PERIODS.map((period) => presenceKey(toDayKey(day), period)));
}

export function isMemberPresent(member: Pick<Member, 'presence'>, day: string, period: MealPeriodId): boolean {
  return member.presence === null || member.presence.includes(presenceKey(day, period));
}

export function presentMembers<T extends Pick<Member, 'presence'>>(members: T[], day: string, period: MealPeriodId): T[] {
  return members.filter((member) => isMemberPresent(member, day, period));
}

// Ramène une sélection complète à `null` ("tout le séjour"), pour que le
// participant reste présent si les dates du voyage changent plus tard.
export function normalizePresence(keys: string[] | null, days: Date[]): string[] | null {
  if (keys === null) return null;
  const all = allPresenceKeys(days);
  const selected = new Set(keys);
  if (all.every((key) => selected.has(key))) return null;
  return all.filter((key) => selected.has(key));
}
