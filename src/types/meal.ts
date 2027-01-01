import type { ShoppingCategoryId } from './shopping';

// Créneaux de repas fixes (inspirés de references/vacances-copains/App.jsx,
// où chaque jour a exactement ces deux créneaux). Dupliqué dans
// firestore.rules — garder synchro.
export const MEAL_PERIODS = ['midi', 'soir'] as const;
export type MealPeriodId = (typeof MEAL_PERIODS)[number];

// Premier / dernier repas compté d'un voyage : un créneau, ou 'aucun' quand
// on arrive après le dîner (premier jour sans repas) ou qu'on part le matin
// (dernier jour sans repas).
export type TripMealBound = MealPeriodId | 'aucun';

// Plage horaire indicative de chaque créneau, uniquement pour placer les
// repas dans le calendrier de l'onglet Planning (un repas n'a pas d'heure
// précise, voir MealSlot). Même plage que la "Midi" des activités.
export const MEAL_PERIOD_TIMES: Record<MealPeriodId, { startMinutes: number; endMinutes: number }> = {
  midi: { startMinutes: 12 * 60, endMinutes: 14 * 60 },
  soir: { startMinutes: 19 * 60 + 30, endMinutes: 21 * 60 + 30 },
};

// Couleur des repas dans le Planning, distincte des 6 couleurs de catégories
// d'activité (voir ACTIVITY_CATEGORIES).
export const MEAL_COLOR = '#E39B2D';

// Type de plat — un créneau peut contenir plusieurs repas (un par type),
// comme dans la référence (Entrée/Plat/Dessert par créneau).
export const MEAL_COURSES = ['entree', 'plat', 'dessert'] as const;
export type MealCourseId = (typeof MEAL_COURSES)[number];

// Une couleur par type de plat (rebord de carte et badge, choix d'Anaïs du
// 2026-12-15) : on repère d'un coup d'œil la composition des repas. Tons
// assez foncés pour un texte blanc lisible sur le badge.
export const MEAL_COURSE_COLORS: Record<MealCourseId, string> = {
  entree: '#1F8A7F',
  plat: '#B8621A',
  dessert: '#B8467A',
};

// Unités disponibles pour un ingrédient (reprend UNITS de la référence).
export const SHOPPING_UNITS = ['pieces', 'sachet', 'boite', 'grammes', 'litre', 'kg'] as const;
export type ShoppingUnit = (typeof SHOPPING_UNITS)[number];

// Mesures de cuisine, pour les ingrédients d'un repas seulement : on
// n'achète pas une cuillère, un article ajouté à la main n'en propose donc
// pas. Enregistrées à part dans Firestore, voir mealMeasure.ts.
export const KITCHEN_UNITS = ['cas', 'cac', 'pincee'] as const;
export type KitchenUnit = (typeof KITCHEN_UNITS)[number];

export const INGREDIENT_UNITS = [...SHOPPING_UNITS, ...KITCHEN_UNITS] as const;
export type IngredientUnit = (typeof INGREDIENT_UNITS)[number];

export type MealVoteValue = 'yes' | 'no';

export interface MealIngredient {
  id: string;
  name: string;
  qty: number;
  unit: IngredientUnit;
  // Catégorisée dès la création pour ne pas avoir à le refaire dans l'onglet
  // Courses — reste un simple défaut : si quelqu'un la change côté Courses,
  // cette valeur-là (persistée sur le ShoppingItem) prend le dessus.
  category: ShoppingCategoryId | null;
}

// Jour + créneau planifié — null tant que le repas n'est qu'une proposition
// (pool "Propositions", comme les activités). Pas d'heure précise : un repas
// se place sur Midi ou Soir, pas de plage horaire libre.
export interface MealSlot {
  day: string;
  period: MealPeriodId;
}

export interface Meal {
  id: string;
  title: string;
  course: MealCourseId;
  // "Couverts prévus" — le nombre de personnes réellement attendues.
  servings: number;
  // Base de portions de la recette : les quantités des ingrédients sont
  // écrites pour ce nombre-là, et mises à l'échelle à l'affichage par
  // servings/recipeServings (jamais réécrites dans les ingrédients eux-mêmes).
  recipeServings: number;
  recipeUrl: string | null;
  // Photo dont la recette a été lue, gardée depuis le 2027-01-01.
  recipePhotoUrl: string | null;
  // Plusieurs cuisiniers possibles — n'importe qui parmi les inscrits.
  cooks: string[];
  ingredients: MealIngredient[];
  slot: MealSlot | null;
  // Moment souhaité tant que le repas n'est pas planifié (« Plutôt
  // déjeuner / dîner »), null = pas d'avis. Présélectionne le créneau à la
  // planification. Champ facultatif ajouté le 2026-12-15 : les repas plus
  // anciens n'en ont pas.
  preferredPeriod: MealPeriodId | null;
  proposedBy: string;
  proposedByName: string;
  proposedAt: Date;
  yesCount: number;
  noCount: number;
}

export interface MealVote {
  uid: string;
  value: MealVoteValue;
  votedAt: Date;
}

// Photo de recette encore sur le téléphone, à envoyer à l'enregistrement.
export interface LocalRecipePhoto {
  uri: string;
  contentType: string;
}

export interface CreateMealInput {
  title: string;
  course: MealCourseId;
  servings: number;
  recipeServings: number;
  recipeUrl?: string | null;
  // Nouveau repas seulement : la photo choisie, puis son adresse une fois envoyée.
  recipePhoto?: LocalRecipePhoto | null;
  recipePhotoUrl?: string | null;
  cooks?: string[];
  ingredients: MealIngredient[];
  slot?: MealSlot | null;
  preferredPeriod?: MealPeriodId | null;
}
