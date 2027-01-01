import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { db } from '../services/firebase/config';
import type { MealComment } from '../types/mealComment';

function commentsRef(tripId: string) {
  return collection(db, 'trips', tripId, 'mealComments');
}

function commentFromFirestore(id: string, data: Record<string, unknown>): MealComment {
  return {
    id,
    mealId: data.mealId as string,
    text: data.text as string,
    authorUid: data.authorUid as string,
    authorName: data.authorName as string,
    // null le temps de l'aller-retour serveur (voir mealRepository).
    createdAt: (data.createdAt as Timestamp | null)?.toDate() ?? new Date(),
    editedAt: (data.editedAt as Timestamp | null)?.toDate() ?? null,
  };
}

export function subscribeToMealComments(
  tripId: string,
  onChange: (comments: MealComment[]) => void,
  onError: () => void
): () => void {
  return onSnapshot(
    commentsRef(tripId),
    (snap) => onChange(snap.docs.map((d) => commentFromFirestore(d.id, d.data()))),
    onError
  );
}

export async function addMealComment(
  tripId: string,
  input: Pick<MealComment, 'mealId' | 'text' | 'authorUid' | 'authorName'>
): Promise<void> {
  await setDoc(doc(commentsRef(tripId)), { ...input, createdAt: serverTimestamp(), editedAt: null });
}

export async function updateMealComment(tripId: string, commentId: string, text: string): Promise<void> {
  await updateDoc(doc(commentsRef(tripId), commentId), { text, editedAt: serverTimestamp() });
}

export async function deleteMealComment(tripId: string, commentId: string): Promise<void> {
  await deleteDoc(doc(commentsRef(tripId), commentId));
}

// Ménage après la suppression d'un repas : ses commentaires ne sont plus
// visibles nulle part. Les règles ne l'autorisent qu'une fois le repas parti.
export async function deleteCommentsOfMeal(tripId: string, mealId: string): Promise<void> {
  const snap = await getDocs(query(commentsRef(tripId), where('mealId', '==', mealId)));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}
