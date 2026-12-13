// Catégories fixes (inspirées de references/vacances-copains/App.jsx, const
// TYPES) — l'utilisateur doit en choisir une, ce n'est pas un tag libre.
// Dupliqué dans firestore.rules (les règles ne peuvent pas importer de code
// TS) — garder les deux listes synchronisées si elle change. Les libellés
// vivent dans les fichiers i18n (clés activities.categories.<id>), pas ici,
// pour rester traduisibles.
export const ACTIVITY_CATEGORIES = [
  { id: 'loisirs', color: '#3B6EA5' },
  { id: 'culturel', color: '#8E5AA8' },
  { id: 'sportif', color: '#2FA69A' },
  { id: 'detente', color: '#C9A227' },
  { id: 'gastro', color: '#C2461F' },
  { id: 'sortie', color: '#D6336C' },
] as const;

export type ActivityCategoryId = (typeof ACTIVITY_CATEGORIES)[number]['id'];

// Moment de la journée privilégié pour l'activité (préférence, pas un
// engagement — 'any' est la valeur par défaut). Dupliqué dans
// firestore.rules — garder synchro.
export const ACTIVITY_MOMENTS = ['journee', 'matin', 'apresmidi', 'soir', 'any'] as const;
export type ActivityMomentId = (typeof ACTIVITY_MOMENTS)[number];

export type VoteValue = 'yes' | 'no' | 'maybe';

// Créneau planifié directement à la proposition : un jour précis du voyage
// (clé 'YYYY-MM-DD') + une heure de début et de fin, en minutes depuis
// minuit (0-1439 pour startMinutes, endMinutes > startMinutes, <= 1440).
// Ce format numérique (plutôt qu'un texte libre) est ce qui permettra de
// positionner l'activité sur un planning jour par la suite. null tant que
// l'activité n'est pas planifiée (valeur par défaut, "Non planifié").
export interface ActivitySlot {
  day: string;
  startMinutes: number;
  endMinutes: number;
}

// Créneaux rapides proposables depuis la carte d'activité (PlanActivityModal)
// et le formulaire complet (ActivityForm, via SlotFields) — reprend le
// découpage jour de references/vacances-copains (const PARTS). Choisir un
// créneau préremplit début/fin avec sa plage par défaut ; l'utilisateur peut
// ensuite l'ajuster librement avant d'enregistrer.
export const ACTIVITY_PLAN_PARTS = [
  { id: 'matin', startMinutes: 9 * 60, endMinutes: 12 * 60 },
  { id: 'midi', startMinutes: 12 * 60, endMinutes: 14 * 60 },
  { id: 'apresmidi', startMinutes: 14 * 60, endMinutes: 17 * 60 },
  { id: 'soir', startMinutes: 19 * 60, endMinutes: 23 * 60 },
  { id: 'journee', startMinutes: 9 * 60, endMinutes: 23 * 60 },
] as const;
export type ActivityPlanPartId = (typeof ACTIVITY_PLAN_PARTS)[number]['id'];

// Lien entre le moment privilégié (information pour les votants) et le
// créneau de planification : planifier une activité reprend directement le
// créneau correspondant à son moment ('any' n'en a pas). Utilisé par
// ActivityForm et PlanActivityModal.
export function planPartForMoment(moment: ActivityMomentId) {
  return ACTIVITY_PLAN_PARTS.find((part) => part.id === moment);
}

// Sens inverse : le moment qui correspond exactement à un créneau planifié
// (aucun pour "Midi" ou des horaires personnalisés).
export function momentForSlot(startMinutes: number, endMinutes: number): ActivityMomentId | null {
  const part = ACTIVITY_PLAN_PARTS.find((p) => p.startMinutes === startMinutes && p.endMinutes === endMinutes);
  return part && part.id !== 'midi' ? part.id : null;
}

export interface Activity {
  id: string;
  name: string;
  description: string | null;
  category: ActivityCategoryId;
  moment: ActivityMomentId;
  slot: ActivitySlot | null;
  comment: string | null;
  proposedBy: string;
  proposedByName: string;
  proposedAt: Date;
  yesCount: number;
  noCount: number;
  maybeCount: number;
  // Qui participe réellement à l'activité — distinct du vote. null = pas
  // encore forcé, la liste effective par défaut est calculée en direct à
  // partir des votants "Oui" (voir ActivityParticipants). Dès qu'un membre
  // force un ajout/retrait, devient une liste explicite persistée qui ne
  // suit plus automatiquement les nouveaux votes.
  participants: string[] | null;
}

export interface Vote {
  uid: string;
  value: VoteValue;
  votedAt: Date;
}

export interface CreateActivityInput {
  name: string;
  description?: string | null;
  category: ActivityCategoryId;
  moment?: ActivityMomentId;
  slot?: ActivitySlot | null;
  comment?: string | null;
}
