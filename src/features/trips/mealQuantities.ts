import type { MealIngredient } from '../../types/meal';

// Quantités d'un repas : stockées pour la base (recipeServings), montrées et
// envoyées aux Courses pour le nombre de personnes du repas (servings).

export function roundQty(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function scaleIngredients(ingredients: MealIngredient[], factor: number): MealIngredient[] {
  if (factor === 1) return ingredients;
  return ingredients.map((ingredient) => ({ ...ingredient, qty: roundQty(ingredient.qty * factor, 4) }));
}

export function hasQuantities(ingredients: MealIngredient[]): boolean {
  return ingredients.some((ingredient) => ingredient.name.trim().length > 0 && ingredient.qty > 0);
}

// Ce qu'on enregistre. Sans recette, il n'y a pas de base à retenir : les
// quantités sont réécrites pour le nombre de personnes choisi.
export function toStoredQuantities(
  ingredients: MealIngredient[],
  servings: number,
  base: number,
  fromRecipe: boolean
): { servings: number; recipeServings: number; ingredients: MealIngredient[] } {
  if (fromRecipe || base === servings) return { servings, recipeServings: base, ingredients };
  return { servings, recipeServings: servings, ingredients: scaleIngredients(ingredients, servings / base) };
}

// Saisie d'une quantité : le texte tapé (« 1, », « 0,5 ») est gardé tel quel
// dans le champ, seule sa valeur est lue. Virgule ou point.
export function isQtyInput(text: string): boolean {
  return /^\d*[.,]?\d*$/.test(text);
}

export function parseQtyInput(text: string): number {
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

// Sans séparateur de milliers : « 1 500 » ne serait plus relisible.
export function formatQtyInput(qty: number, locale: string): string {
  if (!(qty > 0)) return '';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 4, useGrouping: false }).format(qty);
}
