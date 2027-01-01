import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

import { db } from '../services/firebase/config';
import { deleteUploadedPhoto } from '../services/firebase/storageService';
import { changeStamp } from './changeStamp';
import { deleteCommentsOfMeal } from './mealCommentRepository';
import { decodeIngredient, encodeIngredient, type StoredIngredient } from '../types/mealMeasure';
import { normalizeShoppingCategory } from '../types/shopping';
import type {
  CreateMealInput,
  Meal,
  MealCourseId,
  MealPeriodId,
  MealSlot,
  MealVote,
  MealVoteValue,
} from '../types/meal';

// serverTimestamp() résout côté serveur : le tout premier snapshot local
// livré par onSnapshot juste après une écriture (avant l'aller-retour
// serveur) contient encore `null` pour ce champ — le listener sera notifié
// à nouveau avec la vraie valeur dès qu'elle est confirmée. new Date() sert
// de valeur temporaire le temps de cette résolution, jamais persistée.
function timestampToDate(value: unknown): Date {
  return (value as Timestamp | null)?.toDate() ?? new Date();
}

function mealFromFirestore(id: string, data: Record<string, unknown>): Meal {
  return {
    id,
    title: data.title as string,
    course: data.course as MealCourseId,
    servings: data.servings as number,
    recipeServings: data.recipeServings as number,
    recipeUrl: (data.recipeUrl as string | null) ?? null,
    recipePhotoUrl: (data.recipePhotoUrl as string | null) ?? null,
    cooks: (data.cooks as string[]) ?? [],
    ingredients: ((data.ingredients as StoredIngredient[]) ?? []).map((ingredient) => ({
      ...decodeIngredient(ingredient),
      category: normalizeShoppingCategory(ingredient.category),
    })),
    slot: (data.slot as MealSlot | null) ?? null,
    preferredPeriod: data.preferredPeriod === 'midi' || data.preferredPeriod === 'soir' ? (data.preferredPeriod as MealPeriodId) : null,
    proposedBy: data.proposedBy as string,
    proposedByName: data.proposedByName as string,
    proposedAt: timestampToDate(data.proposedAt),
    yesCount: (data.yesCount as number) ?? 0,
    noCount: (data.noCount as number) ?? 0,
  };
}

function mealVoteFromFirestore(uid: string, data: Record<string, unknown>): MealVote {
  return {
    uid,
    value: data.value as MealVoteValue,
    votedAt: timestampToDate(data.votedAt),
  };
}

export async function createMeal(
  tripId: string,
  uid: string,
  proposedByName: string,
  input: CreateMealInput
): Promise<string> {
  const mealRef = doc(collection(db, 'trips', tripId, 'meals'));
  await setDoc(mealRef, {
    title: input.title,
    course: input.course,
    servings: input.servings,
    recipeServings: input.recipeServings,
    recipeUrl: input.recipeUrl ?? null,
    recipePhotoUrl: input.recipePhotoUrl ?? null,
    cooks: input.cooks ?? [],
    ingredients: input.ingredients.map(encodeIngredient),
    slot: input.slot ?? null,
    preferredPeriod: input.preferredPeriod ?? null,
    proposedBy: uid,
    proposedByName,
    proposedAt: serverTimestamp(),
    yesCount: 0,
    noCount: 0,
  });
  return mealRef.id;
}

// Temps réel : plusieurs membres peuvent proposer/voter en même temps sur le
// même écran (donnée réellement collaborative, cf. CLAUDE.md). Retourne la
// fonction de désabonnement — à appeler à la sortie de l'écran.
export function subscribeToMeals(tripId: string, onChange: (meals: Meal[]) => void): () => void {
  const mealsQuery = query(collection(db, 'trips', tripId, 'meals'), orderBy('proposedAt', 'desc'));
  return onSnapshot(mealsQuery, (snapshot) => {
    onChange(snapshot.docs.map((d) => mealFromFirestore(d.id, d.data())));
  });
}

// Écran détail : un seul repas, en temps réel (ses votes se modifient
// pendant que l'utilisateur regarde/édite la fiche).
export function subscribeToMeal(
  tripId: string,
  mealId: string,
  onChange: (meal: Meal | null) => void
): () => void {
  return onSnapshot(doc(db, 'trips', tripId, 'meals', mealId), (snapshot) => {
    onChange(snapshot.exists() ? mealFromFirestore(snapshot.id, snapshot.data()) : null);
  });
}

export function subscribeToMealVotes(
  tripId: string,
  mealId: string,
  onChange: (votes: MealVote[]) => void
): () => void {
  const votesRef = collection(db, 'trips', tripId, 'meals', mealId, 'votes');
  return onSnapshot(votesRef, (snapshot) => {
    onChange(snapshot.docs.map((d) => mealVoteFromFirestore(d.id, d.data())));
  });
}

// Modifie les informations de la proposition (tout sauf la provenance) —
// accessible à tout membre du voyage, pas seulement au créateur (pas de
// rôle organisateur, cf. CLAUDE.md).
//
// base : le repas tel qu'il était à l'ouverture du formulaire. On n'écrit
// que les champs que l'utilisateur a changés par rapport à lui : si
// quelqu'un d'autre a planifié le repas ou changé ses couverts pendant ce
// temps, son changement est gardé au lieu d'être effacé par l'ancienne
// valeur restée dans le formulaire.
export async function updateMeal(
  tripId: string,
  mealId: string,
  input: CreateMealInput,
  base?: Meal | null
): Promise<void> {
  const next: Record<string, unknown> = {
    title: input.title,
    course: input.course,
    servings: input.servings,
    recipeServings: input.recipeServings,
    recipeUrl: input.recipeUrl ?? null,
    cooks: input.cooks ?? [],
    ingredients: input.ingredients,
    slot: input.slot ?? null,
    preferredPeriod: input.preferredPeriod ?? null,
  };
  const patch = base
    ? Object.fromEntries(
        Object.entries(next).filter(
          ([key, value]) => JSON.stringify(value) !== JSON.stringify((base as unknown as Record<string, unknown>)[key] ?? null)
        )
      )
    : next;
  if (Object.keys(patch).length === 0) return;
  // Après la comparaison, faite sur les quantités telles qu'affichées.
  if (patch.ingredients) patch.ingredients = input.ingredients.map(encodeIngredient);
  await updateDoc(doc(db, 'trips', tripId, 'meals', mealId), { ...patch, ...changeStamp() });
}

// Planification rapide depuis la carte (voir PlanMealModal) — ne touche que
// le créneau, sans passer par le formulaire d'édition complet.
// servings : couverts recalés sur les présents au nouveau créneau, si
// l'utilisateur l'a accepté.
export async function updateMealSlot(
  tripId: string,
  mealId: string,
  slot: MealSlot | null,
  servings?: number
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'meals', mealId), {
    slot,
    ...(servings ? { servings } : {}),
    ...changeStamp(),
  });
}

// Les votes de la sous-collection ne sont pas supprimés en cascade
// (Firestore ne le fait pas nativement) mais deviennent inaccessibles depuis
// l'app une fois le repas disparu de la liste.
export async function deleteMeal(tripId: string, mealId: string, recipePhotoUrl: string | null): Promise<void> {
  await deleteDoc(doc(db, 'trips', tripId, 'meals', mealId));
  // Sans attendre : le repas est déjà supprimé, un ménage raté est sans gravité.
  void deleteCommentsOfMeal(tripId, mealId).catch(() => undefined);
  if (recipePhotoUrl) void deleteUploadedPhoto(recipePhotoUrl).catch(() => undefined);
}

// Compteurs agrégés ajustés via transaction — jamais recalculés à partir de
// toute la sous-collection votes/, comme l'exige CLAUDE.md. Vote à deux sens
// seulement (Oui/Non), contrairement aux activités.
export async function castMealVote(
  tripId: string,
  mealId: string,
  uid: string,
  value: MealVoteValue
): Promise<void> {
  const mealRef = doc(db, 'trips', tripId, 'meals', mealId);
  const voteRef = doc(db, 'trips', tripId, 'meals', mealId, 'votes', uid);

  await runTransaction(db, async (transaction) => {
    const mealSnap = await transaction.get(mealRef);
    const voteSnap = await transaction.get(voteRef);
    if (!mealSnap.exists()) return;

    const data = mealSnap.data();
    const counts: Record<MealVoteValue, number> = {
      yes: (data.yesCount as number) ?? 0,
      no: (data.noCount as number) ?? 0,
    };
    const previousValue = voteSnap.exists() ? (voteSnap.data().value as MealVoteValue) : null;
    if (previousValue) {
      counts[previousValue] = Math.max(0, counts[previousValue] - 1);
    }
    // Toucher de nouveau son propre vote le retire.
    if (previousValue === value) {
      transaction.delete(voteRef);
    } else {
      counts[value] += 1;
      transaction.set(voteRef, { value, votedAt: serverTimestamp() });
    }
    transaction.update(mealRef, { yesCount: counts.yes, noCount: counts.no });
  });
}
