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

// Lecture d'une page de recette (voir functions/src/recipe.ts) : lignes
// d'ingrédients brutes, le découpage se fait dans recipeImport.ts.
export interface RecipeImportResult {
  source: 'structured' | 'none';
  site: string;
  title: string | null;
  servings: number | null;
  // Absente si la fonction déployée est plus ancienne.
  category?: string | null;
  ingredients: string[];
}

const importRecipeCallable = httpsCallable<{ url: string }, RecipeImportResult>(functions, 'importRecipe');

export async function importRecipe(url: string): Promise<RecipeImportResult> {
  const response = await importRecipeCallable({ url });
  return response.data;
}
