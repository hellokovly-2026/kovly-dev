import type { MealPeriodId, ShoppingUnit } from './meal';

// Rayons de courses (repris de references/vacances-copains/App.jsx, const
// CATEGORIES) — dupliqué dans firestore.rules, garder synchro. Libellés
// dans les fichiers i18n (clés shopping.categories.<id>).
export const SHOPPING_CATEGORIES = [
  { id: 'fruits_legumes', emoji: '🥦' },
  { id: 'viande_poisson', emoji: '🥩' },
  { id: 'frais', emoji: '🧀' },
  { id: 'surgeles', emoji: '🧊' },
  { id: 'epicerie', emoji: '🥫' },
  { id: 'boissons', emoji: '🥤' },
  { id: 'maison', emoji: '🧽' },
  { id: 'autres', emoji: '🧺' },
] as const;
export type ShoppingCategoryId = (typeof SHOPPING_CATEGORIES)[number]['id'];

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
  unit: ShoppingUnit;
  qty: number;
  dishes: { mealId: string; title: string; day: string | null; period: MealPeriodId | null }[];
  state: ShoppingItem | null;
}
