// Saisie des quantités d'ingrédients.
//
// Lancer : npm run test:unit
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatQtyInput, isQtyInput, parseQtyInput, roundQty } from '../src/features/trips/mealQuantities.ts';

// Reproduit la frappe, touche par touche, comme dans IngredientRow.
function type(text: string, scaleRatio = 1) {
  let draft = '';
  let qty = 0;
  for (const key of text) {
    if (!isQtyInput(draft + key)) continue;
    draft += key;
    qty = scaleRatio === 1 ? parseQtyInput(draft) : roundQty(parseQtyInput(draft) / scaleRatio, 4);
  }
  return { draft, qty };
}

describe('quantités', () => {
  it('garde la virgule et les zéros pendant la frappe', () => {
    assert.deepEqual(type('1,5'), { draft: '1,5', qty: 1.5 });
    assert.deepEqual(type('0,5'), { draft: '0,5', qty: 0.5 });
    assert.deepEqual(type('0,05'), { draft: '0,05', qty: 0.05 });
  });
  it('accepte aussi le point', () => {
    assert.deepEqual(type('1.25'), { draft: '1.25', qty: 1.25 });
  });
  it('ignore une deuxième virgule et les lettres', () => {
    assert.deepEqual(type('1,,5a'), { draft: '1,5', qty: 1.5 });
  });
  it('compte une virgule seule comme une quantité absente', () => {
    assert.equal(parseQtyInput(','), 0);
    assert.equal(parseQtyInput(''), 0);
  });
  it('reste juste quand la recette est adaptée au nombre de personnes', () => {
    const { draft, qty } = type('1,5', 1.5);
    assert.equal(draft, '1,5');
    assert.equal(roundQty(qty * 1.5, 2), 1.5);
  });
  it('réaffiche une valeur que le champ sait relire', () => {
    assert.equal(formatQtyInput(1.5, 'fr'), '1,5');
    assert.equal(formatQtyInput(1500, 'fr'), '1500');
    assert.equal(formatQtyInput(0, 'fr'), '');
    assert.equal(parseQtyInput(formatQtyInput(1500.25, 'en')), 1500.25);
  });
});
