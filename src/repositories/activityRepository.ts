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
import { changeStamp } from './changeStamp';
import type {
  Activity,
  ActivityCategoryId,
  ActivityMomentId,
  ActivitySlot,
  CreateActivityInput,
  Vote,
  VoteValue,
} from '../types/activity';

// serverTimestamp() résout côté serveur : le tout premier snapshot local
// livré par onSnapshot juste après une écriture (avant l'aller-retour
// serveur) contient encore `null` pour ce champ — le listener sera notifié
// à nouveau avec la vraie valeur dès qu'elle est confirmée. new Date() sert
// de valeur temporaire le temps de cette résolution, jamais persistée.
function timestampToDate(value: unknown): Date {
  return (value as Timestamp | null)?.toDate() ?? new Date();
}

function activityFromFirestore(id: string, data: Record<string, unknown>): Activity {
  return {
    id,
    name: data.name as string,
    description: (data.description as string | null) ?? null,
    category: data.category as ActivityCategoryId,
    moment: (data.moment as ActivityMomentId) ?? 'any',
    slot: (data.slot as ActivitySlot | null) ?? null,
    comment: (data.comment as string | null) ?? null,
    proposedBy: data.proposedBy as string,
    proposedByName: data.proposedByName as string,
    proposedAt: timestampToDate(data.proposedAt),
    yesCount: (data.yesCount as number) ?? 0,
    noCount: (data.noCount as number) ?? 0,
    maybeCount: (data.maybeCount as number) ?? 0,
    participants: (data.participants as string[] | null) ?? null,
  };
}

function voteFromFirestore(uid: string, data: Record<string, unknown>): Vote {
  return {
    uid,
    value: data.value as VoteValue,
    votedAt: timestampToDate(data.votedAt),
  };
}

export async function createActivity(
  tripId: string,
  uid: string,
  proposedByName: string,
  input: CreateActivityInput
): Promise<string> {
  const activityRef = doc(collection(db, 'trips', tripId, 'activities'));
  await setDoc(activityRef, {
    name: input.name,
    description: input.description ?? null,
    category: input.category,
    moment: input.moment ?? 'any',
    slot: input.slot ?? null,
    comment: input.comment ?? null,
    proposedBy: uid,
    proposedByName,
    proposedAt: serverTimestamp(),
    yesCount: 0,
    noCount: 0,
    maybeCount: 0,
    participants: null,
  });
  return activityRef.id;
}

// Temps réel : plusieurs membres peuvent proposer/voter en même temps sur le
// même écran (donnée réellement collaborative, cf. CLAUDE.md). Retourne la
// fonction de désabonnement — à appeler à la sortie de l'écran.
export function subscribeToActivities(
  tripId: string,
  onChange: (activities: Activity[]) => void
): () => void {
  const activitiesQuery = query(
    collection(db, 'trips', tripId, 'activities'),
    orderBy('proposedAt', 'desc')
  );
  return onSnapshot(activitiesQuery, (snapshot) => {
    onChange(snapshot.docs.map((d) => activityFromFirestore(d.id, d.data())));
  });
}

// Écran détail : une seule activité, en temps réel (ses votes se modifient
// pendant que l'utilisateur regarde/édite la fiche).
export function subscribeToActivity(
  tripId: string,
  activityId: string,
  onChange: (activity: Activity | null) => void
): () => void {
  return onSnapshot(doc(db, 'trips', tripId, 'activities', activityId), (snapshot) => {
    onChange(snapshot.exists() ? activityFromFirestore(snapshot.id, snapshot.data()) : null);
  });
}

export function subscribeToVotes(
  tripId: string,
  activityId: string,
  onChange: (votes: Vote[]) => void
): () => void {
  const votesRef = collection(db, 'trips', tripId, 'activities', activityId, 'votes');
  return onSnapshot(votesRef, (snapshot) => {
    onChange(snapshot.docs.map((d) => voteFromFirestore(d.id, d.data())));
  });
}

// Modifie les informations de la proposition (nom, description, catégorie,
// moment, créneau, commentaire) — accessible à tout membre du voyage, pas
// seulement au créateur (pas de rôle organisateur, cf. CLAUDE.md). La
// provenance (proposedBy/proposedByName/proposedAt) n'est jamais touchée ici.
export async function updateActivity(
  tripId: string,
  activityId: string,
  input: CreateActivityInput
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'activities', activityId), {
    name: input.name,
    description: input.description ?? null,
    category: input.category,
    moment: input.moment ?? 'any',
    slot: input.slot ?? null,
    comment: input.comment ?? null,
    ...changeStamp(),
  });
}

// Planification rapide depuis la carte (voir PlanActivityModal) — ne touche
// que le créneau, sans passer par le formulaire d'édition complet.
export async function updateActivitySlot(
  tripId: string,
  activityId: string,
  slot: ActivitySlot | null
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'activities', activityId), { slot, ...changeStamp() });
}

// Force la liste des participants réels (distincte du vote — voir
// ActivityParticipants) — appelée à chaque tap sur un membre, comme
// updateActivitySlot, sans passer par le formulaire d'édition complet.
export async function updateActivityParticipants(
  tripId: string,
  activityId: string,
  participants: string[]
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'activities', activityId), { participants });
}

// Les votes de la sous-collection ne sont pas supprimés en cascade
// (Firestore ne le fait pas nativement) mais deviennent inaccessibles depuis
// l'app une fois l'activité disparue de la liste.
export async function deleteActivity(tripId: string, activityId: string): Promise<void> {
  await deleteDoc(doc(db, 'trips', tripId, 'activities', activityId));
}

// Compteurs agrégés ajustés via transaction (lit l'ancien vote, corrige les
// compteurs en conséquence, écrit le nouveau vote) — jamais recalculés à
// partir de toute la sous-collection votes/, comme l'exige CLAUDE.md.
export async function castVote(
  tripId: string,
  activityId: string,
  uid: string,
  value: VoteValue
): Promise<void> {
  const activityRef = doc(db, 'trips', tripId, 'activities', activityId);
  const voteRef = doc(db, 'trips', tripId, 'activities', activityId, 'votes', uid);

  await runTransaction(db, async (transaction) => {
    const activitySnap = await transaction.get(activityRef);
    const voteSnap = await transaction.get(voteRef);
    if (!activitySnap.exists()) return;

    const data = activitySnap.data();
    const counts: Record<VoteValue, number> = {
      yes: (data.yesCount as number) ?? 0,
      no: (data.noCount as number) ?? 0,
      maybe: (data.maybeCount as number) ?? 0,
    };
    const previousValue = voteSnap.exists() ? (voteSnap.data().value as VoteValue) : null;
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
    transaction.update(activityRef, {
      yesCount: counts.yes,
      noCount: counts.no,
      maybeCount: counts.maybe,
    });
  });
}
