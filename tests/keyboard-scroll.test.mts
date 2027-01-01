// Calculs du clavier Android (FormScrollView), sans téléphone.
//
// Lancer : npm run test:unit
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hiddenHeight, keyboardTopOf, scrollToReveal } from '../src/components/keyboardScroll.ts';

// Écran de 850 points, clavier de 330 : il commence à 520.
const view = { viewTop: 80, viewBottom: 830, keyboardTop: 520, margin: 24 };

describe('clavier Android', () => {
  it('remonte un champ caché juste au-dessus du clavier', () => {
    const delta = scrollToReveal({ ...view, fieldTop: 640, fieldBottom: 720 });
    assert.equal(720 - delta, 520 - 24);
  });
  it('ne bouge pas un champ déjà visible', () => {
    assert.equal(scrollToReveal({ ...view, fieldTop: 300, fieldBottom: 380 }), 0);
  });
  it('redescend vers un champ passé au-dessus du cadre', () => {
    assert.equal(scrollToReveal({ ...view, fieldTop: 40, fieldBottom: 92 }), -64);
  });
  it('montre la fin d’un champ plus haut que la place disponible', () => {
    const delta = scrollToReveal({ ...view, fieldTop: 100, fieldBottom: 700 });
    assert.equal(700 - delta, 520 - 24);
  });
  it('ne compte pas le clavier deux fois si Android a réduit la fenêtre', () => {
    assert.equal(hiddenHeight(520, 520), 0);
    assert.equal(hiddenHeight(830, 520), 310);
  });
  it('se fie à la hauteur du clavier si Android annonce tout l’écran visible', () => {
    assert.equal(keyboardTopOf(850, 330, 850), 520);
    assert.equal(keyboardTopOf(500, 330, 850), 500);
  });
});
