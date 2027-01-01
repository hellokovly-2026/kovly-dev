import type { IngredientUnit, Meal, MealIngredient } from '../../types/meal';
import type { AggregatedShoppingLine, BoughtQty, ShoppingCategoryId, ShoppingItem } from '../../types/shopping';
import { guessShoppingCategory } from './shoppingCategoryGuess';

// Identifiant stable d'un ingrédient = nom+unité normalisés — c'est aussi
// l'id du document Firestore trips/{tripId}/shoppingItems/{key} qui porte
// son état coché/assigné/catégorie. Neutralise les caractères invalides
// dans un id de document Firestore ('/', etc.), quel que soit le nom tapé.
// Porté de references/vacances-copains/App.jsx (const ingKey).
export function ingredientKey(name: string, unit: string): string {
  return `${name.trim().toLowerCase()}||${unit}`.replace(/[/#[\]]/g, '-');
}

// Quantité d'un ingrédient mise à l'échelle des couverts réellement prévus
// pour ce repas (la quantité brute stockée est toujours écrite pour
// recipeServings personnes).
export function scaledIngredientQty(meal: Meal, ingredient: MealIngredient): number {
  const base = meal.recipeServings || meal.servings;
  return ingredient.qty * (meal.servings / base);
}

// Cuillères à soupe et à café : une seule ligne par ingrédient, comptée en
// cuillères à café (1 à soupe = 3 à café) puis montrée en cuillères à soupe
// dès qu'il y en a une.
const TEASPOONS: Partial<Record<IngredientUnit, number>> = { cas: 3, cac: 1 };
const SPOON_KEY = 'cuillere';

// Agrège les ingrédients des repas planifiés seulement (une proposition pas
// encore choisie n'a rien à faire dans les courses : retour d'Anaïs,
// 2026-12-27), sous forme de lignes de courses (une par nom+unité), en additionnant les quantités à
// l'échelle et en listant les plats contributeurs. Recalculée en direct à
// chaque changement des repas — jamais persistée elle-même (seul l'état
// coché/assigné/catégorie de chaque ligne vit dans shoppingItems). Porté de
// la fonction `shopping` (useMemo) de la référence.
export function computeShoppingLines(meals: Meal[], itemStates: ShoppingItem[]): AggregatedShoppingLine[] {
  const stateByKey = new Map(itemStates.filter((item) => !item.manual).map((item) => [item.id, item]));
  const lines = new Map<string, AggregatedShoppingLine>();
  // Catégorie choisie sur l'ingrédient à la création d'un repas — sert de
  // suggestion tant que personne ne l'a explicitement (re)catégorisée dans
  // Courses (state.category, qui prend le dessus s'il est renseigné).
  const suggestedCategoryByKey = new Map<string, ShoppingCategoryId>();

  meals.filter((meal) => meal.slot).forEach((meal) => {
    meal.ingredients.forEach((ingredient) => {
      const teaspoons = TEASPOONS[ingredient.unit];
      const key = ingredientKey(ingredient.name, teaspoons ? SPOON_KEY : ingredient.unit);
      const qty = scaledIngredientQty(meal, ingredient) * (teaspoons ?? 1);
      const existing = lines.get(key);
      const dish = { mealId: meal.id, title: meal.title, day: meal.slot?.day ?? null, period: meal.slot?.period ?? null };

      if (ingredient.category && !suggestedCategoryByKey.has(key)) {
        suggestedCategoryByKey.set(key, ingredient.category);
      }

      if (existing) {
        existing.qty += qty;
        if (!existing.dishes.some((d) => d.mealId === meal.id)) existing.dishes.push(dish);
      } else {
        lines.set(key, {
          key,
          name: ingredient.name,
          unit: teaspoons ? 'cac' : ingredient.unit,
          qty,
          dishes: [dish],
          state: stateByKey.get(key) ?? null,
        });
      }
    });
  });

  lines.forEach((line, key) => {
    if (line.unit === 'cac' && line.qty >= 3) {
      line.unit = 'cas';
      line.qty /= 3;
    }
    if (line.state?.category) return;
    // Sinon le rayon de l'ingrédient, sinon un rayon deviné d'après son nom
    // (tests par agents : tout arrivait en « Non catégorisé »).
    const suggested = suggestedCategoryByKey.get(key) ?? guessShoppingCategory(line.name);
    if (!suggested) return;
    line.state = { ...(line.state ?? emptyShoppingState(key)), category: suggested };
  });

  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function emptyShoppingState(id: string): ShoppingItem {
  return { id, manual: false, done: false, assignedTo: null, category: null, name: null, qty: null, unit: null };
}

// Suggestion de nom d'ingrédient proche (faute de frappe, abréviation,
// pluriel) — jamais une fusion automatique, juste une proposition qu'on
// confirme ou ignore. Porté tel quel de la référence (normalizeIngName /
// levenshtein / findSimilarName).
const DIACRITICS_PATTERN = /[̀-ͯ]/g;

function normalizeIngredientName(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(DIACRITICS_PATTERN, '');
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function ingredientWords(name: string): string[] {
  return normalizeIngredientName(name).split(/\s+/);
}

// Même ingrédient au singulier ou au pluriel (« Tomate » / « Tomates »).
// C'est le seul cas où l'import reprend d'office le nom existant.
export function isSameIngredient(a: string, b: string): boolean {
  const singular = (name: string) => ingredientWords(name).map((word) => (word.length > 3 ? word.replace(/[sx]$/, '') : word)).join(' ');
  return singular(a) === singular(b);
}

// Un mot de plus désigne un autre produit : « Lait de coco » n'est pas du
// « Lait », ni « Pommes de terre » des « Pommes » (retour d'Anaïs,
// 2027-01-01). Seuls des noms de même nombre de mots sont comparés.
//
// Retourne le nom existant proche du nom saisi, ou null si aucun ne l'est
// (ou si le nom saisi est trop court pour que la comparaison ait du sens).
export function findSimilarIngredientName(name: string, existingNames: string[]): string | null {
  const normalized = normalizeIngredientName(name);
  if (normalized.length < 3) return null;

  const samePlural = existingNames.find(
    (candidate) => normalizeIngredientName(candidate) !== normalized && isSameIngredient(candidate, name)
  );
  if (samePlural) return samePlural;

  for (const candidate of existingNames) {
    const normalizedCandidate = normalizeIngredientName(candidate);
    if (normalizedCandidate === normalized || normalizedCandidate.length < 3) continue;
    if (ingredientWords(candidate).length !== ingredientWords(name).length) continue;

    const shorterLength = Math.min(normalizedCandidate.length, normalized.length);
    const isPrefix =
      (normalizedCandidate.startsWith(normalized) || normalized.startsWith(normalizedCandidate)) &&
      shorterLength >= 4;
    const isTypo = shorterLength >= 5 && levenshteinDistance(normalized, normalizedCandidate) <= 2;

    if (isPrefix || isTypo) return candidate;
  }
  return null;
}

// Quantité affichée dans les Courses : on n'achète pas 1,5 oignon ni 1,5
// boîte, donc pièces, sachets et boîtes sont arrondis à l'unité supérieure ;
// les poids et volumes gardent 2 décimales, au format de la langue (« 1,5 »
// en français, pas « 1.5 »).
const COUNTABLE_UNITS = new Set(['pieces', 'sachet', 'boite', 'pincee']);
const SPOON_UNITS = new Set(['cas', 'cac']);

// Quantité à acheter : les pièces, sachets et boîtes s'achètent entiers ;
// les cuillères se comptent à la demie.
export function roundShoppingQty(qty: number, unit: string): number {
  if (SPOON_UNITS.has(unit)) return Math.ceil(Math.round(qty * 2000) / 1000) / 2;
  return COUNTABLE_UNITS.has(unit) ? Math.ceil(Math.round(qty * 1000) / 1000) : qty;
}

export function formatShoppingQty(qty: number, unit: string, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(roundShoppingQty(qty, unit));
}

const QTY_TOLERANCE = 1e-6;

// Ce qui est déjà acheté sur la quantité demandée. Un article coché revient
// dans la liste si un repas ajouté ensuite en demande davantage.
export function shoppingStatus(
  qty: number,
  unit: IngredientUnit,
  state: Pick<ShoppingItem, 'done' | 'bought'> | null
): { needed: number; bought: number; done: boolean } {
  const needed = roundShoppingQty(qty, unit);
  const known = state?.bought && state.bought.done === state.done ? boughtInUnit(state.bought, unit) : null;
  if (known === null) return { needed, bought: state?.done ? needed : 0, done: state?.done ?? false };
  const done = known >= needed - QTY_TOLERANCE;
  return { needed, bought: done ? needed : known, done };
}

function boughtInUnit(bought: BoughtQty, unit: IngredientUnit): number | null {
  if (bought.unit === unit) return bought.qty;
  const from = TEASPOONS[bought.unit];
  const to = TEASPOONS[unit];
  return from && to ? (bought.qty * from) / to : null;
}

// Ce qu'on enregistre quand on a acheté `qty` sur `needed`.
export function boughtPatch(qty: number, needed: number, unit: IngredientUnit): { done: boolean; bought: BoughtQty | null } {
  if (qty <= 0) return { done: false, bought: null };
  const done = qty >= needed - QTY_TOLERANCE;
  return { done, bought: { qty: done ? needed : qty, unit, done } };
}

// Pas des boutons − et + de l'achat partiel.
export function shoppingStep(needed: number, unit: IngredientUnit): number {
  if (unit === 'grammes') return needed > 500 ? 100 : 50;
  return unit === 'kg' || unit === 'litre' ? 0.5 : 1;
}

// Recherche dans les Courses : sans accents ni majuscules, « oeuf » trouve
// « Œufs ».
export function matchesShoppingSearch(name: string, search: string): boolean {
  const simplify = (value: string) => normalizeIngredientName(value).replace(/œ/g, 'oe').replace(/æ/g, 'ae');
  return simplify(name).includes(simplify(search));
}
