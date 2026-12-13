import { getFunctions, httpsCallable } from 'firebase/functions';

import { firebaseApp } from './config';

export interface DestinationSearchResult {
  name: string;
  country: string;
  lat: number;
  lng: number;
}

// Région alignée avec celle déclarée sur la Cloud Function (functions/src/index.ts).
const functions = getFunctions(firebaseApp, 'europe-west1');

const searchDestinationsCallable = httpsCallable<
  { query: string },
  { results: DestinationSearchResult[] }
>(functions, 'searchDestinations');

export async function searchDestinations(query: string): Promise<DestinationSearchResult[]> {
  const response = await searchDestinationsCallable({ query });
  return response.data.results;
}
