// Courses : achat partiel, retour d'un article coché, recherche.
//
// Lancer : npm run test:unit
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { boughtPatch, matchesShoppingSearch, shoppingStatus, shoppingStep } from '../src/features/trips/shoppingUtils.ts';

describe('achat partiel', () => {
  it('garde 2 plaquettes achetées sur 3', () => {
    const state = boughtPatch(2, 3, 'pieces');
    assert.equal(state.done, false);
    assert.deepEqual(shoppingStatus(3, 'pieces', state), { needed: 3, bought: 2, done: false });
  });
  it('coche l’article quand tout est acheté, le décoche à zéro', () => {
    assert.equal(boughtPatch(3, 3, 'pieces').done, true);
    assert.deepEqual(boughtPatch(0, 3, 'pieces'), { done: false, bought: null });
  });
  it('fait revenir un article coché si un repas en redemande', () => {
    const state = boughtPatch(2, 2, 'pieces');
    assert.deepEqual(shoppingStatus(3, 'pieces', state), { needed: 3, bought: 2, done: false });
  });
  it('considère l’article acheté si la quantité demandée baisse', () => {
    assert.deepEqual(shoppingStatus(1.5, 'pieces', boughtPatch(2, 3, 'pieces')), { needed: 2, bought: 2, done: true });
  });
  it('suit les poids non ronds', () => {
    const needed = shoppingStatus(4 / 3, 'kg', null).needed;
    assert.equal(shoppingStatus(4 / 3, 'kg', boughtPatch(needed, needed, 'kg')).done, true);
  });
  it('convertit les cuillères quand la ligne change d’unité', () => {
    assert.deepEqual(shoppingStatus(2, 'cas', boughtPatch(2, 2, 'cac')), { needed: 2, bought: 2 / 3, done: false });
  });
});

describe('anciennes versions de l’app', () => {
  it('un article coché sans quantité reste coché', () => {
    assert.deepEqual(shoppingStatus(3, 'pieces', { done: true }), { needed: 3, bought: 3, done: true });
    assert.deepEqual(shoppingStatus(3, 'pieces', null), { needed: 3, bought: 0, done: false });
  });
  it('leur coche compte plus que la quantité d’avant', () => {
    assert.equal(shoppingStatus(3, 'pieces', { ...boughtPatch(2, 3, 'pieces'), done: true }).done, true);
    assert.equal(shoppingStatus(3, 'pieces', { ...boughtPatch(3, 3, 'pieces'), done: false }).bought, 0);
  });
});

describe('recherche', () => {
  it('ignore accents et majuscules', () => {
    assert.ok(matchesShoppingSearch('Crème fraîche', 'CREME'));
    assert.ok(matchesShoppingSearch('Œufs', 'oeuf'));
    assert.ok(matchesShoppingSearch('Lait de coco', 'coco'));
    assert.ok(!matchesShoppingSearch('Lait', 'coco'));
  });
  it('avance par pas utiles', () => {
    assert.deepEqual([shoppingStep(3, 'pieces'), shoppingStep(200, 'grammes'), shoppingStep(800, 'grammes'), shoppingStep(1.5, 'kg')], [1, 50, 100, 0.5]);
  });
});
