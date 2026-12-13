import type { ShoppingCategoryId } from './shopping';

// Créneaux de repas fixes (inspirés de references/vacances-copains/App.jsx,
// où chaque jour a exactement ces deux créneaux). Dupliqué dans
// firestore.rules — garder synchro.
export const MEAL_PERIODS = ['midi', 'soir'] as const;
export type MealPeriodId = (typeof MEAL_PERIODS)[number];

// Type de plat — un créneau peut contenir plusieurs repas (un par type),
// comme dans la référence (Entrée/Plat/Dessert par créneau).
export const MEAL_COURSES = ['entree', 'plat', 'dessert'] as const;
export type MealCourseId = (typeof MEAL_COURSES)[number];

// Unités disponibles pour un ingrédient (reprend UNITS de la référence).
export const SHOPPING_UNITS = ['pieces', 'sachet', 'boite', 'grammes', 'litre', 'kg'] as const;
export type ShoppingUnit = (typeof SHOPPING_UNITS)[number];

export type MealVoteValue = 'yes' | 'no';

export interface MealIngredient {
  id: string;
  name: string;
  qty: number;
  unit: ShoppingUnit;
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
  // Plusieurs cuisiniers possibles — n'importe qui parmi les inscrits.
  cooks: string[];
  ingredients: MealIngredient[];
  slot: MealSlot | null;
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

export interface CreateMealInput {
  title: string;
  course: MealCourseId;
  servings: number;
  recipeServings: number;
  recipeUrl?: string | null;
  cooks?: string[];
  ingredients: MealIngredient[];
  slot?: MealSlot | null;
}
