import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { subscribeToTrip, subscribeToTripMembers } from '../../repositories/tripRepository';
import type { Member, Trip } from '../../types/trip';

// Le voyage ouvert, partagé par les quatre onglets : un seul écouteur
// Firestore pour l'en-tête de chaque onglet (nom et dates du voyage), fermé
// quand on quitte le voyage.
const TripContext = createContext<Trip | null>(null);

// Ses participants, pour la rangée d'avatars de l'en-tête (même principe :
// un seul écouteur pour les quatre onglets).
const TripMembersContext = createContext<Member[]>([]);

export function TripProvider({ tripId, children }: { tripId: string; children: ReactNode }) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);

  useEffect(() => subscribeToTrip(tripId, setTrip), [tripId]);
  useEffect(() => subscribeToTripMembers(tripId, setMembers), [tripId]);

  return (
    <TripContext.Provider value={trip}>
      <TripMembersContext.Provider value={members}>{children}</TripMembersContext.Provider>
    </TripContext.Provider>
  );
}

export function useCurrentTrip(): Trip | null {
  return useContext(TripContext);
}

export function useTripMembers(): Member[] {
  return useContext(TripMembersContext);
}
