// Cuillères et pincées : lecture des recettes, courses, enregistrement.
//
// Lancer : npm run test:unit
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { matchIngredient, parseIngredientLine, refineAiLine } from '../src/features/trips/recipeImport.ts';
import { computeShoppingLines, findSimilarIngredientName, formatShoppingQty, isSameIngredient } from '../src/features/trips/shoppingUtils.ts';
import { decodeIngredient, encodeIngredient } from '../src/types/mealMeasure.ts';
import type { Meal, MealIngredient } from '../src/types/meal.ts';

const ing = (name: string, qty: number, unit: MealIngredient['unit']): MealIngredient => ({ id: name, name, qty, unit, category: 'epicerie' });
const meal = (id: string, ingredients: MealIngredient[], servings = 4): Meal => ({
  id, title: id, course: 'plat', servings, recipeServings: 4, recipeUrl: null, cooks: [], ingredients,
  slot: { day: '2027-01-02', period: 'soir' }, preferredPeriod: null, proposedBy: 'a', proposedByName: 'A',
  proposedAt: new Date(0), yesCount: 0, noCount: 0,
});
const shown = (meals: Meal[]) =>
  computeShoppingLines(meals, []).map((l) => `${formatShoppingQty(l.qty, l.unit, 'fr')} ${l.unit} ${l.name}`);

describe('recettes', () => {
  const cases: [string, number, string, string][] = [
    ['2 c. à soupe de curry', 2, 'cas', 'Curry'],
    ['1 cuillère à café de sel', 1, 'cac', 'Sel'],
    ['3 cuillères à soupe d’huile d’olive', 3, 'cas', 'Huile d’olive'],
    ['1/2 c. à c. de cumin', 0.5, 'cac', 'Cumin'],
    ['1 càs de miel', 1, 'cas', 'Miel'],
    ['1 cuil. à soupe bombée de farine', 1, 'cas', 'Farine'],
    ['2 pincées de sel', 2, 'pincee', 'Sel'],
    ['2 tbsp of sugar', 2, 'cas', 'Sugar'],
    ['200 g de farine', 200, 'grammes', 'Farine'],
    ['20 cl de crème', 0.2, 'litre', 'Crème'],
    ['3 citrons', 3, 'pieces', 'Citrons'],
  ];
  for (const [line, qty, unit, name] of cases) {
    it(line, () => {
      const parsed = parseIngredientLine(line);
      assert.deepEqual([parsed.qty, parsed.unit, parsed.name, parsed.needsCheck], [qty, unit, name, false]);
    });
  }
  it('garde « 1 pièce, à vérifier » pour une gousse', () => {
    const parsed = parseIngredientLine('2 gousses d’ail');
    assert.deepEqual([parsed.qty, parsed.unit, parsed.needsCheck], [1, 'pieces', true]);
  });
  it('retrouve la cuillère dans le texte d’origine lu par l’IA', () => {
    const line = refineAiLine({ raw: '2 c. à soupe de curry', name: 'Curry', qty: 1, unit: 'pieces', needsCheck: true });
    assert.deepEqual([line.qty, line.unit, line.needsCheck], [2, 'cas', false]);
    const egg = { raw: '1 œuf', name: 'Œuf', qty: 1, unit: 'pieces' as const, needsCheck: false };
    assert.deepEqual(refineAiLine(egg), egg);
  });
});

describe('rapprochement des ingrédients', () => {
  for (const [name, other] of [['Lait de coco', 'Lait'], ['Lait', 'Lait de coco'], ['Pommes de terre', 'Pommes'], ['Crème de coco', 'Crème'], ['Farine de maïs', 'Farine'], ['Lait de coco', 'Lait de soja']]) {
    it(`« ${name} » n'est pas « ${other} »`, () => {
      assert.deepEqual(matchIngredient(name, [], [other]), { kind: 'none' });
      assert.equal(findSimilarIngredientName(name, [other]), null);
    });
  }
  it('reprend d’office le singulier ou le pluriel', () => {
    for (const [name, other] of [['Tomate', 'Tomates'], ['Poireaux', 'Poireau'], ['Pomme de terre', 'Pommes de terre']]) {
      assert.deepEqual(matchIngredient(name, [], [other]), { kind: 'similar', name: other });
      assert.ok(isSameIngredient(name, other));
    }
  });
  it('préfère le même ingrédient à un nom seulement proche', () => {
    assert.equal(findSimilarIngredientName('Poireaux', ['Poire', 'Poireau']), 'Poireau');
  });
  it('propose un nom proche sans le reprendre d’office', () => {
    for (const [name, other] of [['Mozza', 'Mozzarella'], ['Mozarella', 'Mozzarella'], ['Poireaux', 'Poire'], ['Courgettes', 'Courge']]) {
      assert.equal(matchIngredient(name, [], [other]).kind, 'similar');
      assert.ok(!isSameIngredient(name, other));
    }
  });
});

describe('courses', () => {
  it('additionne les cuillères entre repas, selon les personnes', () => {
    assert.deepEqual(shown([meal('m1', [ing('Curry', 2, 'cas')], 6), meal('m2', [ing('curry', 1, 'cas')])]), ['4 cas Curry']);
  });
  it('regroupe cuillères à soupe et à café sur une ligne', () => {
    assert.deepEqual(shown([meal('m1', [ing('Sel', 1, 'cas')]), meal('m2', [ing('Sel', 1, 'cac')])]), ['1,5 cas Sel']);
    assert.deepEqual(shown([meal('m1', [ing('Sel', 1, 'cac')]), meal('m2', [ing('Sel', 1, 'cac')])]), ['2 cac Sel']);
  });
  it('arrondit les pincées et garde les autres unités', () => {
    assert.deepEqual(shown([meal('m1', [ing('Sel', 1, 'pincee'), ing('Poulet', 1, 'kg')], 6)]), ['1,5 kg Poulet', '2 pincee Sel']);
  });
});

describe('enregistrement', () => {
  it('laisse « 1 pièce » aux anciennes versions et relit la vraie mesure', () => {
    const stored = encodeIngredient(ing('Curry', 3, 'cas'));
    assert.deepEqual([stored.qty, stored.unit, stored.measure], [1, 'pieces', { qty: 3, unit: 'cas' }]);
    assert.deepEqual(decodeIngredient(stored), ing('Curry', 3, 'cas'));
  });
  it('respecte un changement fait depuis une ancienne version', () => {
    const stored = { ...encodeIngredient(ing('Curry', 3, 'cas')), qty: 50, unit: 'grammes' as const };
    assert.deepEqual(decodeIngredient(stored), ing('Curry', 50, 'grammes'));
  });
  it('ne touche pas aux autres ingrédients', () => {
    assert.deepEqual(encodeIngredient(ing('Poulet', 1.5, 'kg')), ing('Poulet', 1.5, 'kg'));
    assert.deepEqual(decodeIngredient(ing('Citron', 1, 'pieces')), ing('Citron', 1, 'pieces'));
  });
});
