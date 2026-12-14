import {
  Timestamp,
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { db } from '../services/firebase/config';
import type {
  CreateTripInput,
  JoinTripInput,
  Member,
  Trip,
  TripStatus,
} from '../types/trip';

// serverTimestamp() résout côté serveur : le tout premier snapshot local
// livré juste après une écriture (avant l'aller-retour serveur) contient
// encore `null` pour ce champ. new Date() sert de valeur temporaire le temps
// de cette résolution, jamais persistée.
function timestampToDate(value: unknown): Date {
  return (value as Timestamp | null)?.toDate() ?? new Date();
}

function tripFromFirestore(id: string, data: Record<string, unknown>): Trip {
  return {
    id,
    name: data.name as string,
    startDate: (data.startDate as Timestamp).toDate(),
    endDate: (data.endDate as Timestamp).toDate(),
    destinations: (data.destinations as Trip['destinations']) ?? [],
    status: data.status as Trip['status'],
    createdBy: data.createdBy as string,
    createdAt: timestampToDate(data.createdAt),
    expensesLink: (data.expensesLink as string | null | undefined) ?? null,
    firstMealPeriod: data.firstMealPeriod === 'soir' || data.firstMealPeriod === 'aucun' ? data.firstMealPeriod : 'midi',
    lastMealPeriod: data.lastMealPeriod === 'midi' || data.lastMealPeriod === 'aucun' ? data.lastMealPeriod : 'soir',
  };
}

function memberFromFirestore(uid: string, data: Record<string, unknown>): Member {
  return {
    uid,
    displayName: data.displayName as string,
    color: data.color as Member['color'],
    photoURL: (data.photoURL as string | null) ?? null,
    initials: data.initials as string,
    joinedAt: timestampToDate(data.joinedAt),
    activitiesSeenAt: (data.activitiesSeenAt as Timestamp | null | undefined)?.toDate() ?? null,
    presence: (data.presence as string[] | null | undefined) ?? null,
  };
}

export async function createTrip(uid: string, input: CreateTripInput): Promise<string> {
  const tripRef = doc(collection(db, 'trips'));
  await setDoc(tripRef, {
    name: input.name,
    startDate: Timestamp.fromDate(input.startDate),
    endDate: Timestamp.fromDate(input.endDate),
    destinations: input.destinations ?? [],
    firstMealPeriod: input.firstMealPeriod,
    lastMealPeriod: input.lastMealPeriod,
    status: 'active',
    createdBy: uid,
    createdAt: serverTimestamp(),
  });
  return tripRef.id;
}

export async function getTrip(tripId: string): Promise<Trip | null> {
  const snap = await getDoc(doc(db, 'trips', tripId));
  if (!snap.exists()) return null;
  return tripFromFirestore(snap.id, snap.data());
}

export async function joinTrip(
  tripId: string,
  uid: string,
  input: JoinTripInput
): Promise<void> {
  await setDoc(doc(db, 'trips', tripId, 'members', uid), {
    uid,
    displayName: input.displayName,
    color: input.color,
    photoURL: input.photoURL ?? null,
    initials: input.initials,
    presence: input.presence,
    joinedAt: serverTimestamp(),
  });
}

export function subscribeToTripMembers(tripId: string, onChange: (members: Member[]) => void): () => void {
  return onSnapshot(collection(db, 'trips', tripId, 'members'), (snap) => {
    onChange(snap.docs.map((d) => memberFromFirestore(d.id, d.data())));
  });
}

export function subscribeToMember(tripId: string, uid: string, onChange: (member: Member | null) => void): () => void {
  return onSnapshot(doc(db, 'trips', tripId, 'members', uid), (snap) => {
    onChange(snap.exists() ? memberFromFirestore(snap.id, snap.data()) : null);
  });
}

// Profil d'un participant pour ce voyage (écran "Mon profil") — uniquement
// le sien, voir firestore.rules.
export async function updateMemberProfile(
  tripId: string,
  uid: string,
  input: Pick<Member, 'displayName' | 'color' | 'photoURL' | 'initials' | 'presence'>
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'members', uid), {
    displayName: input.displayName,
    color: input.color,
    photoURL: input.photoURL,
    initials: input.initials,
    presence: input.presence,
  });
}

export async function getTripMembers(tripId: string): Promise<Member[]> {
  const snap = await getDocs(collection(db, 'trips', tripId, 'members'));
  return snap.docs.map((d) => memberFromFirestore(d.id, d.data()));
}

// Voyages où l'utilisateur a un document dans members/, tous voyages
// confondus. Nécessite le champ `uid` stocké sur chaque document membre
// (l'ID du document seul ne suffit pas pour une requête collectionGroup) et
// l'index Firestore défini dans firestore.indexes.json.
// Profil (surnom, couleur) choisi dans le dernier Moment rejoint : sert de
// valeur par défaut à la création ou à l'arrivée dans un nouveau Moment,
// plutôt que le début de l'adresse e-mail (tests par agents, U-1).
export async function getLastMemberProfile(uid: string): Promise<Member | null> {
  const membershipDocs = await getDocs(query(collectionGroup(db, 'members'), where('uid', '==', uid)));
  const members = membershipDocs.docs.map((d) => memberFromFirestore(d.id, d.data()));
  if (members.length === 0) return null;
  return members.reduce((latest, member) => (member.joinedAt > latest.joinedAt ? member : latest));
}

export async function getUserTrips(uid: string): Promise<Trip[]> {
  const membershipsQuery = query(collectionGroup(db, 'members'), where('uid', '==', uid));
  const membershipDocs = await getDocs(membershipsQuery);

  const trips = await Promise.all(
    membershipDocs.docs.map(async (memberDoc) => {
      const tripRef = memberDoc.ref.parent.parent;
      if (!tripRef) return null;
      const tripSnap = await getDoc(tripRef);
      return tripSnap.exists() ? tripFromFirestore(tripSnap.id, tripSnap.data()) : null;
    })
  );

  return trips.filter((trip): trip is Trip => trip !== null);
}

// Écoute en direct : le lien des dépenses peut être ajouté par n'importe quel
// membre pendant que les autres ont l'onglet ouvert.
export function subscribeToTrip(tripId: string, onChange: (trip: Trip | null) => void): () => void {
  return onSnapshot(doc(db, 'trips', tripId), (snap) => {
    onChange(snap.exists() ? tripFromFirestore(snap.id, snap.data()) : null);
  });
}

export async function setTripExpensesLink(tripId: string, link: string | null): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId), { expensesLink: link });
}

// Fiche du voyage (nom, dates, destinations, premier/dernier repas) —
// modifiable par tout membre, comme le reste du voyage.
export async function updateTripDetails(tripId: string, input: CreateTripInput): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId), {
    name: input.name,
    startDate: Timestamp.fromDate(input.startDate),
    endDate: Timestamp.fromDate(input.endDate),
    destinations: input.destinations ?? [],
    firstMealPeriod: input.firstMealPeriod,
    lastMealPeriod: input.lastMealPeriod,
  });
}

export async function setTripStatus(tripId: string, status: TripStatus): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId), { status });
}

// Marque l'instant présent comme "vu" pour l'écran Activités de ce membre —
// à appeler après avoir lu la valeur précédente (utilisée pour calculer quelles
// propositions sont "nouvelles depuis la dernière visite").
export async function markActivitiesSeen(tripId: string, uid: string): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'members', uid), {
    activitiesSeenAt: serverTimestamp(),
  });
}
