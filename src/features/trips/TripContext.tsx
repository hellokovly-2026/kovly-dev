import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { subscribeToTrip } from '../../repositories/tripRepository';
import type { Trip } from '../../types/trip';

// Le voyage ouvert, partagé par les quatre onglets : un seul écouteur
// Firestore pour l'en-tête de chaque onglet (nom et dates du voyage), fermé
// quand on quitte le voyage.
const TripContext = createContext<Trip | null>(null);

export function TripProvider({ tripId, children }: { tripId: string; children: ReactNode }) {
  const [trip, setTrip] = useState<Trip | null>(null);

  useEffect(() => subscribeToTrip(tripId, setTrip), [tripId]);

  return <TripContext.Provider value={trip}>{children}</TripContext.Provider>;
}

export function useCurrentTrip(): Trip | null {
  return useContext(TripContext);
}
