import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import { db } from '../services/firebase/config';
import type {
  CreateTripInput,
  JoinTripInput,
  Member,
  Trip,
} from '../types/trip';

function tripFromFirestore(id: string, data: Record<string, unknown>): Trip {
  return {
    id,
    name: data.name as string,
    startDate: (data.startDate as Timestamp).toDate(),
    endDate: (data.endDate as Timestamp).toDate(),
    destination: (data.destination as Trip['destination']) ?? null,
    status: data.status as Trip['status'],
    createdBy: data.createdBy as string,
    createdAt: (data.createdAt as Timestamp).toDate(),
  };
}

function memberFromFirestore(uid: string, data: Record<string, unknown>): Member {
  return {
    uid,
    displayName: data.displayName as string,
    color: data.color as Member['color'],
    photoURL: (data.photoURL as string | null) ?? null,
    initials: data.initials as string,
    joinedAt: (data.joinedAt as Timestamp).toDate(),
  };
}

export async function createTrip(uid: string, input: CreateTripInput): Promise<string> {
  const tripRef = doc(collection(db, 'trips'));
  await setDoc(tripRef, {
    name: input.name,
    startDate: Timestamp.fromDate(input.startDate),
    endDate: Timestamp.fromDate(input.endDate),
    destination: input.destination ?? null,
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
    displayName: input.displayName,
    color: input.color,
    photoURL: input.photoURL ?? null,
    initials: input.initials,
    joinedAt: serverTimestamp(),
  });
}

export async function getTripMembers(tripId: string): Promise<Member[]> {
  const snap = await getDocs(collection(db, 'trips', tripId, 'members'));
  return snap.docs.map((d) => memberFromFirestore(d.id, d.data()));
}
