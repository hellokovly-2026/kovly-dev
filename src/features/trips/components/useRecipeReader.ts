import { useState } from 'react';

import {
  importRecipe,
  importRecipePhoto,
  importRecipeText,
  type RecipeImageType,
  type RecipeImportResult,
} from '../../../services/firebase/functionsService';
import type { MealCourseId, MealIngredient } from '../../../types/meal';
import { guessShoppingCategory } from '../shoppingCategoryGuess';
import {
  cleanRecipeTitle,
  guessCourse,
  matchIngredient,
  parseIngredientLine,
  refineAiLine,
  parsePastedRecipe,
  type IngredientMatch,
  type ParsedIngredientLine,
} from '../recipeImport';
import { isSameIngredient } from '../shoppingUtils';
import { hasQuantities } from '../mealQuantities';
import type { QuantityChoice } from './QuantityChoiceSheet';

export interface RecipeImportSelection {
  title: string | null;
  course: MealCourseId | null;
  servings: number | null;
  ingredients: MealIngredient[];
  // Réponse à la fenêtre « adapter ou garder » ; absente si la question ne se
  // posait pas (recette déjà pour le bon nombre, ou aucune quantité).
  quantityChoice?: QuantityChoice;
}

export interface ProposedLine {
  parsed: ParsedIngredientLine;
  match: IngredientMatch;
  selected: boolean;
  // Rattacher au nom proche existant (match.kind === 'similar').
  linked: boolean;
}

export type ProposalStatus = {
  kind: 'proposal';
  result: RecipeImportResult;
  // Proposition tirée d'un texte collé plutôt que d'une page lue.
  fromText: boolean;
  // Proposition tirée d'une photo (fromText vaut alors aussi true).
  fromPhoto?: boolean;
  lines: ProposedLine[];
  // Type de plat déduit (null si rien à proposer ou déjà le bon).
  course: MealCourseId | null;
  useCourse: boolean;
  useTitle: boolean;
  // Nombre de personnes de la recette : lu dans la recette, sinon les
  // couverts du repas ; toujours modifiable sur la page de validation.
  servingsValue: number;
  servingsFound: boolean;
};

export type RecipeReaderStatus = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error' } | ProposalStatus;

export const MAX_RECIPE_SERVINGS = 99;

export function clampServings(value: number): number {
  return Math.min(MAX_RECIPE_SERVINGS, Math.max(1, Math.round(value) || 1));
}

// Ajoute https:// si on a collé « www.site.fr/… ».
export function normalizeRecipeUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function looksLikeUrl(value: string): boolean {
  return /^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}/i.test(value.trim());
}

// Un seul mot qui ressemble à une adresse : on lit la page. Tout le reste
// (plusieurs lignes, texte avec un lien dedans…) est lu comme un texte.
export function isSingleUrl(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && !/\s/.test(trimmed) && looksLikeUrl(trimmed);
}

function createIngredientId(): string {
  return `ing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

interface UseRecipeReaderOptions {
  currentTitle: string;
  currentCourse: MealCourseId;
  // Noms des ingrédients déjà saisis dans ce repas / ailleurs dans le Moment.
  mealIngredientNames: string[];
  existingIngredientNames: string[];
  // Couverts du repas : base proposée quand la recette n'en indique pas.
  // Personnes attendues au repas : si la recette est pour un autre nombre, on
  // demande s'il faut adapter les quantités.
  groupPeople: number;
  defaultServings: number;
  onApply: (selection: RecipeImportSelection, fromText: boolean) => void;
}

// Lecture d'une recette (lien ou texte collé) et proposition à cocher —
// partagée entre l'étape 1 de création d'un repas (RecipeStartStep) et la
// section « Lien recette » de la fiche (RecipeLinkSection).
export function useRecipeReader({
  currentTitle,
  currentCourse,
  mealIngredientNames,
  existingIngredientNames,
  defaultServings,
  groupPeople,
  onApply,
}: UseRecipeReaderOptions) {
  const [status, setStatus] = useState<RecipeReaderStatus>({ kind: 'idle' });
  const [pendingChoice, setPendingChoice] = useState<{ ingredients: MealIngredient[]; recipePeople: number } | null>(null);

  function showProposal(result: RecipeImportResult, fromText: boolean, fromPhoto = false) {
    // Lu par l'agent IA : ingrédients déjà découpés ; sinon, découpage des
    // lignes brutes par les règles de l'app.
    const parsedLines: ParsedIngredientLine[] = result.aiIngredients
      ? result.aiIngredients.map((item) => refineAiLine({ ...item, needsCheck: item.needsCheck || item.qty <= 0 }))
      : result.ingredients.map(parseIngredientLine);
    const lines = parsedLines.map((parsed): ProposedLine => {
      const match = matchIngredient(parsed.name, mealIngredientNames, existingIngredientNames);
      return {
        parsed,
        match,
        selected: match.kind !== 'inMeal' && parsed.qty > 0,
        // Un nom seulement proche (« Poireaux » / « Poire ») est proposé,
        // jamais repris sans qu'on le coche.
        linked: match.kind === 'similar' && isSameIngredient(parsed.name, match.name),
      };
    });
    const guessed = guessCourse(result.category, result.title);
    const course = guessed && guessed !== currentCourse ? guessed : null;
    setStatus({
      kind: 'proposal',
      result,
      fromText,
      fromPhoto,
      lines,
      course,
      useCourse: !!course,
      useTitle: !!result.title && currentTitle.trim().length === 0,
      servingsValue: clampServings(result.servings || defaultServings || 4),
      servingsFound: !!result.servings,
    });
  }

  async function readUrl(url: string) {
    if (!looksLikeUrl(url)) {
      setStatus({ kind: 'error' });
      return;
    }
    setStatus({ kind: 'loading' });
    try {
      const raw = await importRecipe(normalizeRecipeUrl(url));
      showProposal({ ...raw, title: raw.title ? cleanRecipeTitle(raw.title) || raw.title : null }, false);
    } catch {
      setStatus({ kind: 'error' });
    }
  }

  async function readText(text: string) {
    const pasted = parsePastedRecipe(text);
    const local: RecipeImportResult = {
      source: pasted.ingredients.length > 0 ? 'structured' : 'none',
      site: '',
      title: pasted.title,
      servings: pasted.servings,
      ingredients: pasted.ingredients,
    };
    if (pasted.ingredients.length > 0) {
      showProposal(local, true);
      return;
    }
    // Rien trouvé par les règles de l'app (texte écrit d'une traite,
    // tournures libres) : repli sur l'agent IA de la Cloud Function.
    setStatus({ kind: 'loading' });
    try {
      const fromAi = await importRecipeText(text);
      showProposal(fromAi.ingredients.length > 0 ? fromAi : local, true);
    } catch {
      showProposal(local, true);
    }
  }

  async function readPhoto(data: string, mediaType: RecipeImageType) {
    setStatus({ kind: 'loading' });
    try {
      const result = await importRecipePhoto(data, mediaType);
      showProposal(result, true, true);
    } catch {
      setStatus({ kind: 'error' });
    }
  }

  function updateProposal(update: (current: ProposalStatus) => RecipeReaderStatus) {
    setStatus((current) => (current.kind === 'proposal' ? update(current) : current));
  }

  // Sans réponse, la question est posée d'abord si elle est utile ; la
  // proposition reste en place tant qu'on n'a pas choisi.
  function apply(quantityChoice?: QuantityChoice) {
    if (status.kind !== 'proposal') return;
    const ingredients = status.lines
      .filter((line) => line.selected)
      .map((line): MealIngredient => {
        const { match, parsed } = line;
        const name =
          match.kind === 'existing' || match.kind === 'inMeal' || (match.kind === 'similar' && line.linked)
            ? match.name
            : parsed.name;
        return { id: createIngredientId(), name, qty: parsed.qty, unit: parsed.unit, category: guessShoppingCategory(name) };
      });
    const recipePeople = status.servingsValue;
    if (!quantityChoice && recipePeople > 0 && recipePeople !== groupPeople && hasQuantities(ingredients)) {
      setPendingChoice({ ingredients, recipePeople });
      return;
    }
    setPendingChoice(null);
    const fromText = status.fromText;
    setStatus({ kind: 'idle' });
    onApply(
      {
        title: status.useTitle ? status.result.title : null,
        course: status.useCourse ? status.course : null,
        servings: status.servingsValue,
        ingredients,
        quantityChoice,
      },
      fromText
    );
  }

  const selectedCount = status.kind === 'proposal' ? status.lines.filter((line) => line.selected).length : 0;

  return { status, setStatus, readUrl, readText, readPhoto, updateProposal, apply, selectedCount, pendingChoice, cancelChoice: () => setPendingChoice(null) };
}
