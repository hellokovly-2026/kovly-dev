import type { IngredientUnit, MealPeriodId, ShoppingUnit } from './meal';

// Rayons de courses (repris de references/vacances-copains/App.jsx, const
// CATEGORIES) — dupliqué dans firestore.rules, garder synchro. Libellés
// dans les fichiers i18n (clés shopping.categories.<id>), icônes et
// couleurs dans features/trips/components/ShoppingCategoryIcon.tsx.
// "viande_poisson" a été séparé en "viande" et "poisson" le 2026-12-13.
export const SHOPPING_CATEGORIES = [
  { id: 'fruits_legumes' },
  { id: 'viande' },
  { id: 'poisson' },
  { id: 'frais' },
  { id: 'surgeles' },
  { id: 'epicerie' },
  { id: 'boissons' },
  { id: 'maison' },
  { id: 'autres' },
] as const;
export type ShoppingCategoryId = (typeof SHOPPING_CATEGORIES)[number]['id'];

const SHOPPING_CATEGORY_IDS: readonly string[] = SHOPPING_CATEGORIES.map((c) => c.id);

// Lecture d'un rayon stocké : les données d'avant la séparation portent
// encore "viande_poisson", rangé désormais dans "viande" (chacun peut le
// déplacer en "poisson") ; une valeur inconnue devient "sans rayon".
export function normalizeShoppingCategory(value: unknown): ShoppingCategoryId | null {
  if (value === 'viande_poisson') return 'viande';
  return typeof value === 'string' && SHOPPING_CATEGORY_IDS.includes(value) ? (value as ShoppingCategoryId) : null;
}

// `done` recopie la coche écrite en même temps : les versions jusqu'à la
// 1.4.2 ne changent que la coche. Si les deux diffèrent, quelqu'un a coché ou
// décoché depuis une ancienne version, et c'est sa coche qui compte.
export interface BoughtQty {
  qty: number;
  unit: IngredientUnit;
  done: boolean;
}

// Une seule collection Firestore pour deux natures d'article, distinguées
// par `manual` — reprend le principe de la référence : un article "dérivé"
// (manual: false) ne fait que porter l'état coché/assigné/catégorie d'un
// ingrédient identifié par sa clé (nom+unité, voir ingredientKey()), ses
// nom/quantité/unité viennent de l'agrégation en direct des repas, pas d'ici.
// Un article "manuel" (manual: true) porte lui-même toutes ses infos.
export interface ShoppingItem {
  id: string;
  manual: boolean;
  done: boolean;
  assignedTo: string | null;
  category: ShoppingCategoryId | null;
  // Quantité déjà achetée (voir shoppingStatus). Absente tant que personne n'a
  // coché l'article depuis cette version de l'app.
  bought?: BoughtQty | null;
  // Uniquement renseigné quand manual === true.
  name: string | null;
  qty: number | null;
  unit: ShoppingUnit | null;
}

export interface CreateManualShoppingItemInput {
  name: string;
  qty: number;
  unit: ShoppingUnit;
}

// Une ligne de courses agrégée à l'affichage : la somme des quantités (mises
// à l'échelle) de tous les repas utilisant ce nom+cette unité, plus l'état
// Firestore associé (peut être absent si personne n'a encore coché/assigné/
// catégorisé cet ingrédient).
export interface AggregatedShoppingLine {
  key: string;
  name: string;
  unit: IngredientUnit;
  qty: number;
  dishes: { mealId: string; title: string; day: string | null; period: MealPeriodId | null }[];
  state: ShoppingItem | null;
}
