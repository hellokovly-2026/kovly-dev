import { useEffect, useState } from 'react';

import { subscribeToLodging } from '../repositories/lodgingRepository';
import type { Lodging } from '../types/lodging';

export interface LodgingState {
  status: 'loading' | 'ready' | 'error';
  lodging: Lodging | null;
}

export const LODGING_LOADING: LodgingState = { status: 'loading', lodging: null };

export function useLodging(tripId: string): LodgingState {
  const [state, setState] = useState<LodgingState>(LODGING_LOADING);

  useEffect(() => {
    setState(LODGING_LOADING);
    return subscribeToLodging(
      tripId,
      (lodging) => setState({ status: 'ready', lodging }),
      () => setState({ status: 'error', lodging: null })
    );
  }, [tripId]);

  return state;
}
