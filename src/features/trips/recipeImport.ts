import type { IngredientUnit, MealCourseId } from '../../types/meal';
import { isKitchenUnit } from '../../types/mealMeasure';
import { findSimilarIngredientName } from './shoppingUtils';

// Découpe une ligne d'ingrédient d'une recette (« 200 g de chèvre frais »,
// « 20 cl de crème », « 3 poireaux », « Sel, poivre ») en quantité / unité /
// nom, avec les unités de l'app. Les unités sans équivalent (verre,
// tasse, gousse…) sont ramenées à « pièces » et la ligne est marquée
// à vérifier : la ligne d'origine reste affichée pour corriger à la main.

export interface ParsedIngredientLine {
  raw: string;
  name: string;
  qty: number;
  unit: IngredientUnit;
  // Quantité absente ou unité approximative : décochée par défaut / signalée.
  needsCheck: boolean;
}

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
};

interface UnitRule {
  pattern: RegExp;
  unit: IngredientUnit;
  factor: number;
  approximate?: boolean;
}

// Ordre important : les formes longues avant les abréviations.
const UNIT_RULES: UnitRule[] = [
  { pattern: /^(kilogrammes?|kilos?|kgs?)\.?(?=[\s'’]|$)/i, unit: 'kg', factor: 1 },
  { pattern: /^(grammes?|grams?|grs?|g)\.?(?=[\s'’]|$)/i, unit: 'grammes', factor: 1 },
  { pattern: /^(milligrammes?|mg)\.?(?=[\s'’]|$)/i, unit: 'grammes', factor: 0.001 },
  { pattern: /^(millilitres?|milliliters?|ml)\.?(?=[\s'’]|$)/i, unit: 'litre', factor: 0.001 },
  { pattern: /^(centilitres?|centiliters?|cl)\.?(?=[\s'’]|$)/i, unit: 'litre', factor: 0.01 },
  { pattern: /^(décilitres?|decilitres?|dl)\.?(?=[\s'’]|$)/i, unit: 'litre', factor: 0.1 },
  { pattern: /^(litres?|liters?|l)\.?(?=[\s'’]|$)/i, unit: 'litre', factor: 1 },
  { pattern: /^(sachets?|packets?|sachet)(?=[\s'’]|$)/i, unit: 'sachet', factor: 1 },
  { pattern: /^(boîtes?|boites?|conserves?|cans?|tins?)(?=[\s'’]|$)/i, unit: 'boite', factor: 1 },
  { pattern: /^(pièces?|pieces?|pcs?)\.?(?=[\s'’]|$)/i, unit: 'pieces', factor: 1 },
  { pattern: /^(oz|ounces?)\.?(?=[\s'’]|$)/i, unit: 'grammes', factor: 28.35, approximate: true },
  { pattern: /^(lbs?|pounds?)\.?(?=[\s'’]|$)/i, unit: 'grammes', factor: 453.6, approximate: true },
  // Cuillères et pincées, « rase » ou « bombée » comprises.
  {
    pattern:
      /^(?:c\.?\s?[àa]\.?\s?(?:soupe|s)|cuill(?:è|e)r(?:e|ée)?s?\s+[àa]\s+soupe|cuill?\.?\s+[àa]\s+soupe|càs|cs|tbsps?|tablespoons?)\.?(?:\s+(?:rases?|bombées?))?(?=[\s'’]|$)/i,
    unit: 'cas',
    factor: 1,
  },
  {
    pattern:
      /^(?:c\.?\s?[àa]\.?\s?(?:café|thé|c)|cuill(?:è|e)r(?:e|ée)?s?\s+[àa]\s+(?:café|thé)|cuill?\.?\s+[àa]\s+(?:café|thé)|càc|cc|tsps?|teaspoons?)\.?(?:\s+(?:rases?|bombées?))?(?=[\s'’]|$)/i,
    unit: 'cac',
    factor: 1,
  },
  { pattern: /^(?:pincées?|pinch(?:es)?)(?=[\s'’]|$)/i, unit: 'pincee', factor: 1 },
  // Unités sans équivalent dans l'app : quantité gardée, à vérifier.
  {
    pattern:
      /^(verres?|tasses?|cups?|bols?|noix|noisettes?|filets?|traits?|poignées?|handfuls?|brins?|bottes?|bouquets?|tranches?|slices?|gousses?|cloves?|feuilles?|branches?)\.?(?=[\s'’]|$)/i,
    unit: 'pieces',
    factor: 1,
    approximate: true,
  },
];

// Unités « de comptage » dont le nom de l'ingrédient suit : « 4 tranches
// de jambon » → 4 pièces, sans signaler la ligne. Les autres unités
// approximatives (gousse, brin, verre…) désignent une petite partie d'un
// article : on en achète 1 (« 2 gousses d'ail » → 1 pièce d'ail), à
// vérifier.
const COUNT_WORDS = /^(tranches?|slices?|bottes?|bouquets?)$/i;

function parseNumber(token: string): number | null {
  const trimmed = token.trim();
  if (UNICODE_FRACTIONS[trimmed] !== undefined) return UNICODE_FRACTIONS[trimmed];
  const mixed = trimmed.match(/^(\d+)\s*([½¼¾⅓⅔⅛])$/);
  if (mixed) return Number(mixed[1]) + UNICODE_FRACTIONS[mixed[2]];
  const fraction = trimmed.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) return Number(fraction[2]) > 0 ? Number(fraction[1]) / Number(fraction[2]) : null;
  const n = Number(trimmed.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const QTY_PATTERN =
  /^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+\s*[½¼¾⅓⅔⅛]|[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?)(?:\s*(?:-|à|to|–)\s*(?:\d+(?:[.,]\d+)?))?/i;

function roundQty(value: number): number {
  if (value >= 10) return Math.round(value);
  return Math.round(value * 100) / 100;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function cleanName(value: string): string {
  return value
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*((de la|du|des|de|of)\s+|(de l|d)['’]\s*)/i, '')
    .split(/[,;:]|\s\+\s/)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseIngredientLine(raw: string): ParsedIngredientLine {
  const line = raw.replace(/\s+/g, ' ').trim();
  const qtyMatch = line.match(QTY_PATTERN);

  if (!qtyMatch) {
    // « Sel, poivre », « Huile d'olive » : pas de quantité, à préciser.
    const name = line.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    return { raw: line, name: capitalize(name || line), qty: 0, unit: 'pieces', needsCheck: true };
  }

  let qty: number | null;
  const mixedWhole = qtyMatch[1].match(/^(\d+)\s+(\d+\s*\/\s*\d+)$/);
  if (mixedWhole) {
    const part = parseNumber(mixedWhole[2]);
    qty = Number(mixedWhole[1]) + (part ?? 0);
  } else {
    qty = parseNumber(qtyMatch[1]);
  }

  let rest = line.slice(qtyMatch[0].length).trim();
  let unit: IngredientUnit = 'pieces';
  let needsCheck = qty === null;

  for (const rule of UNIT_RULES) {
    const unitMatch = rest.match(rule.pattern);
    if (!unitMatch) continue;
    const word = unitMatch[0].trim();
    unit = rule.unit;
    if (qty !== null) qty *= rule.factor;
    if (rule.approximate && !COUNT_WORDS.test(word)) {
      needsCheck = true;
      if (rule.unit === 'pieces' && qty !== null) qty = 1;
    }
    rest = rest.slice(unitMatch[0].length).trim();
    break;
  }

  // 1 000 g → 1 kg ; 1 500 g reste en grammes (plus lisible dans Courses).
  if (unit === 'grammes' && qty !== null && qty >= 1000 && qty % 1000 === 0) {
    unit = 'kg';
    qty /= 1000;
  }

  const name = cleanName(rest);
  return {
    raw: line,
    name: capitalize(name || line),
    qty: qty !== null ? roundQty(qty) : 0,
    unit,
    needsCheck: needsCheck || !name,
  };
}

// L'IA ne connaît pas les cuillères : elle répond « 1 pièce, à vérifier »
// (les anciennes versions de l'app attendent ce format) et donne le texte
// d'origine, où l'on retrouve la vraie mesure.
export function refineAiLine(line: ParsedIngredientLine): ParsedIngredientLine {
  if (line.unit !== 'pieces' || line.qty !== 1 || !line.needsCheck) return line;
  const parsed = parseIngredientLine(line.raw);
  if (!isKitchenUnit(parsed.unit) || !(parsed.qty > 0)) return line;
  return { ...line, qty: parsed.qty, unit: parsed.unit, needsCheck: false };
}

const DIACRITICS_PATTERN = /[̀-ͯ]/g;

export function normalizeName(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(DIACRITICS_PATTERN, '');
}

// Correspondance avec les ingrédients déjà présents : dans ce repas
// (`inMeal`, décoché par défaut), ailleurs dans le Moment sous le même nom
// (`existing`, on reprend l'orthographe existante) ou sous un nom proche
// (`similar`, rattachement proposé, jamais imposé).
export type IngredientMatch =
  | { kind: 'none' }
  | { kind: 'inMeal'; name: string }
  | { kind: 'existing'; name: string }
  | { kind: 'similar'; name: string };

export function matchIngredient(name: string, mealNames: string[], momentNames: string[]): IngredientMatch {
  const normalized = normalizeName(name);
  const inMeal = mealNames.find((candidate) => normalizeName(candidate) === normalized);
  if (inMeal) return { kind: 'inMeal', name: inMeal };
  const existing = momentNames.find((candidate) => normalizeName(candidate) === normalized);
  if (existing) return { kind: 'existing', name: existing };
  const similar = findSimilarIngredientName(name, momentNames);
  if (similar) return { kind: 'similar', name: similar };
  return { kind: 'none' };
}

export function formatQty(qty: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(qty);
}

// Nom d'ingrédient normalisé → titre du premier plat du Moment qui l'utilise
// (hors repas en cours d'édition).
export function buildIngredientDishes(
  meals: { id: string; title: string; ingredients: { name: string }[] }[],
  excludeMealId?: string
): Record<string, string> {
  const dishes: Record<string, string> = {};
  meals.forEach((meal) => {
    if (meal.id === excludeMealId) return;
    meal.ingredients.forEach((ingredient) => {
      const key = normalizeName(ingredient.name);
      if (key && !dishes[key]) dishes[key] = meal.title;
    });
  });
  return dishes;
}

// Titre de page souvent suffixé par le site (« … : la meilleure recette »,
// « … - Marmiton »).
export function cleanRecipeTitle(title: string): string {
  return title
    .replace(/\s*[:|–-]\s*(la meilleure recette|recette facile|recette de cuisine|marmiton|750g|cuisine az)\b.*$/i, '')
    .trim();
}

// Texte de recette collé (légende Instagram, message, cahier de famille) :
// mêmes données qu'une page lue par la Cloud Function. Les lignes avec
// quantité sont des ingrédients ; sous un titre « Ingrédients », les lignes
// sans quantité aussi, jusqu'au titre des étapes.
export interface PastedRecipe {
  title: string | null;
  servings: number | null;
  ingredients: string[];
}

// Emojis et puces en début de ligne (« 🥚 3 œufs », « - 200 g de farine »).
// Plages de code plutôt que \p{…}, pas garanti par tous les moteurs JS.
const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const BULLET_PATTERN = /^[\s•·*▪►✓✔→>~=_–—-]+/;
const INGREDIENTS_HEADING = /^(ingr[ée]dients?|ingredients?|liste des courses|il (te|vous) faut)\b[^a-z0-9]*$/i;
const STEPS_HEADING = /^(pr[ée]paration|[ée]tapes?|recette|instructions?|method|directions|steps?|cuisson|d[ée]roul[ée])\b[^a-z0-9]*$/i;
const STEP_LINE = /^\d+\s*[.)]\s|^(étape|step)\s*\d/i;
const SERVINGS_PATTERN = /\b(?:pour|serves|for)\s+(\d{1,2})\b(?:\s*(?:personnes?|pers\.?|parts?|portions?|people|servings?|convives?))?/i;
// « Tatin (4 personnes) », « 6 pers. » : nombre suivi d'un mot de personnes,
// sans « pour » devant (les portions/parts restent exigées avec « pour »,
// « 4 parts de gâteau » pouvant être un ingrédient).
const SERVINGS_BARE_PATTERN = /\b(\d{1,2})\s*(?:personnes?|pers\.|pers\b|convives?|people)/i;

function cleanPastedLine(line: string): string {
  return line.replace(EMOJI_PATTERN, ' ').replace(BULLET_PATTERN, '').replace(/\s+/g, ' ').trim();
}

const MAX_PASTED_INGREDIENTS = 40;
const MAX_LINE_LENGTH = 120;

export function parsePastedRecipe(text: string): PastedRecipe {
  const lines = text
    .split(/\r?\n/)
    .map(cleanPastedLine)
    .filter((line) => line.length > 0 && !/^(#\S+\s*)+$/.test(line));

  const servingsMatch = text.match(SERVINGS_PATTERN) ?? text.match(SERVINGS_BARE_PATTERN);
  const servings = servingsMatch ? Number(servingsMatch[1]) || null : null;

  let title: string | null = null;
  let inIngredients = false;
  let sawHeading = false;
  const ingredients: string[] = [];

  lines.forEach((line, index) => {
    if (INGREDIENTS_HEADING.test(line)) {
      inIngredients = true;
      sawHeading = true;
      return;
    }
    if (STEPS_HEADING.test(line)) {
      inIngredients = false;
      return;
    }
    if (STEP_LINE.test(line) || line.length > MAX_LINE_LENGTH) return;
    // Ligne qui ne fait que donner les portions (« Pour 4 personnes »).
    if (!line.replace(SERVINGS_PATTERN, '').replace(SERVINGS_BARE_PATTERN, '').replace(/[^a-z0-9à-ÿ]/gi, '')) return;

    const hasQty = parseIngredientLine(line).qty > 0;
    // Première ligne sans quantité, avant toute liste : nom du plat.
    if (index === 0 && !hasQty && !inIngredients) {
      // « Mon cake citron, le goûter du dimanche » → « Mon cake citron ».
      title =
        line
          .replace(SERVINGS_PATTERN, '')
          .replace(SERVINGS_BARE_PATTERN, '')
          .replace(/\(\s*\)/g, '')
          .split(/\s*(?:,|;|\||\s[–—-]\s|\.\s|!|\?)\s*/)[0]
          .replace(/[\s:–—-]+$/, '')
          .trim() || null;
      return;
    }
    if (ingredients.length >= MAX_PASTED_INGREDIENTS) return;
    if (hasQty || inIngredients) {
      ingredients.push(line);
    } else if (!sawHeading && line.split(' ').length <= 4 && !/[.!?]$/.test(line)) {
      // Sans titre « Ingrédients », une ligne courte sans quantité
      // (« Sel, poivre ») est probablement un ingrédient aussi.
      ingredients.push(line);
    }
  });

  return { title, servings, ingredients };
}

// Type de plat déduit de la catégorie de la page (« Dessert »,
// « Entrée »…) ou, à défaut, du nom du plat. null = pas d'avis.
const DESSERT_WORDS =
  /(?:^|[^a-zà-ÿ])(desserts?|g[âa]teaux?|cakes?|tartes? (au|aux) (chocolat|citron|pommes?|fraises?|poires?|fruits?)|tartelettes?|crumbles?|mousses? au chocolat|cookies?|brownies?|tiramisu|cr[èe]mes? (br[ûu]l[ée]es?|caramel|dessert)|flans?|clafoutis|cr[êe]pes?|gaufres?|muffins?|madeleines?|financiers?|panna cotta|glaces?|sorbets?|charlottes?|fondants?|moelleux|far breton|riz au lait|[îi]le flottante|meringues?|macarons?|sweet|pudding|pie)(?![a-zà-ÿ])/i;
const STARTER_WORDS = /(?:^|[^a-zà-ÿ])(entr[ée]es?|starters?|appetizers?|ap[ée]ritifs?|amuse-bouches?|tapas|ver?rines?|soupes?|velout[ée]s?|gaspacho|salades? compos[ée]es?)(?![a-zà-ÿ])/i;
const MAIN_WORDS = /(?:^|[^a-zà-ÿ])(plats? principa(l|ux)|plats?|main( course| dish)?|dinner|lunch)(?![a-zà-ÿ])/i;

export function guessCourse(category: string | null | undefined, title: string | null | undefined): MealCourseId | null {
  if (category) {
    if (DESSERT_WORDS.test(category)) return 'dessert';
    if (STARTER_WORDS.test(category)) return 'entree';
    if (MAIN_WORDS.test(category)) return 'plat';
  }
  if (title) {
    if (DESSERT_WORDS.test(title)) return 'dessert';
    if (STARTER_WORDS.test(title)) return 'entree';
  }
  return null;
}
