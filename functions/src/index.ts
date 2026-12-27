import { HttpsError, onCall } from 'firebase-functions/v2/https';

interface OpenMeteoGeocodingResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
}

interface OpenMeteoGeocodingResponse {
  results?: OpenMeteoGeocodingResult[];
}

export interface DestinationSearchResult {
  name: string;
  country: string;
  lat: number;
  lng: number;
}

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 10;

// Proxy vers l'API de géocodage Open-Meteo (gratuite, sans clé) : passe par
// une Cloud Function plutôt qu'un appel direct depuis le client, par choix
// d'architecture (cohérent avec le reste du projet : les appels à des API
// tierces transitent par le backend, pas par l'app).
export const searchDestinations = onCall(
  { region: 'europe-west1' },
  async (request): Promise<{ results: DestinationSearchResult[] }> => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Connecte-toi pour rechercher une destination.');
    }

    const query = typeof request.data?.query === 'string' ? request.data.query.trim() : '';
    if (query.length < MIN_QUERY_LENGTH) {
      return { results: [] };
    }

    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.searchParams.set('name', query);
    url.searchParams.set('count', String(MAX_RESULTS));
    url.searchParams.set('language', 'fr');
    url.searchParams.set('format', 'json');

    let response: Response;
    try {
      response = await fetch(url.toString());
    } catch {
      throw new HttpsError('unavailable', 'La recherche de destination est indisponible.');
    }

    if (!response.ok) {
      throw new HttpsError('unavailable', 'La recherche de destination a échoué.');
    }

    const data = (await response.json()) as OpenMeteoGeocodingResponse;

    const results: DestinationSearchResult[] = (data.results ?? []).map((result) => ({
      name: result.admin1 ? `${result.name}, ${result.admin1}` : result.name,
      country: result.country ?? '',
      lat: result.latitude,
      lng: result.longitude,
    }));

    return { results };
  }
);

export { importRecipe } from './recipe';
export { onTripChange, sendNotifications, remindCooks } from './notifications';
