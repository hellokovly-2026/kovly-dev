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
