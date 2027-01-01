import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

import { db } from '../services/firebase/config';
import { EMPTY_LODGING, type Lodging } from '../types/lodging';

function lodgingRef(tripId: string) {
  return doc(db, 'trips', tripId, 'info', 'lodging');
}

function lodgingFromFirestore(data: Record<string, unknown>): Lodging {
  const keys = Object.keys(EMPTY_LODGING) as (keyof Lodging)[];
  return Object.fromEntries(keys.map((key) => [key, (data[key] as string | null | undefined) ?? null])) as unknown as Lodging;
}

export function subscribeToLodging(
  tripId: string,
  onChange: (lodging: Lodging | null) => void,
  onError: () => void
): () => void {
  return onSnapshot(
    lodgingRef(tripId),
    (snap) => onChange(snap.exists() ? lodgingFromFirestore(snap.data()) : null),
    onError
  );
}

export async function saveLodging(tripId: string, uid: string, changes: Partial<Lodging>): Promise<void> {
  await setDoc(lodgingRef(tripId), { ...changes, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
}
