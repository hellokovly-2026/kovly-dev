import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isLodgingEmpty, listingHost, lodgingChanges, mapsUrl, normalizeListingUrl } from '../src/features/trips/lodging.ts';
import { EMPTY_LODGING } from '../src/types/lodging.ts';

describe("lien de l'annonce", () => {
  it('garde un lien complet, avec ses paramètres', () => {
    const url = 'https://www.airbnb.fr/rooms/12345?check_in=2027-03-12&adults=6';
    assert.equal(normalizeListingUrl(`  ${url} `), url);
    assert.equal(normalizeListingUrl('https://abnb.me/AbC'), 'https://abnb.me/AbC');
  });
  it('complète un lien sans https', () => {
    assert.equal(normalizeListingUrl('abritel.fr/location/1'), 'https://abritel.fr/location/1');
  });
  it('retrouve le lien dans un texte partagé', () => {
    assert.equal(normalizeListingUrl('Villa à Biarritz · 3 chambres\nhttps://www.airbnb.fr/rooms/1'), 'https://www.airbnb.fr/rooms/1');
  });
  it("refuse ce qui n'est pas un lien web", () => {
    for (const text of ['', 'villa des pins', 'airbnb', 'javascript:alert(1)', 'file:///etc/x.txt', 'https://', 'https://airbnb']) {
      assert.equal(normalizeListingUrl(text), null, text);
    }
  });
  it('affiche le nom du site', () => {
    assert.equal(listingHost('https://www.airbnb.fr/rooms/1?x=2'), 'airbnb.fr');
    assert.equal(listingHost('https://gites-de-france.com?x=2'), 'gites-de-france.com');
  });
});

describe('fiche logement', () => {
  it("encode l'adresse pour l'app de cartes", () => {
    assert.equal(mapsUrl('12 rue des Pins & Co', 'android'), 'geo:0,0?q=12%20rue%20des%20Pins%20%26%20Co');
    assert.match(mapsUrl('Biarritz', 'ios'), /^https:\/\/maps\.apple\.com/);
  });
  it('est vide tant que rien n’est rempli', () => {
    assert.equal(isLodgingEmpty(null), true);
    assert.equal(isLodgingEmpty(EMPTY_LODGING), true);
    assert.equal(isLodgingEmpty({ ...EMPTY_LODGING, wifiCode: 'x' }), false);
  });
  it("n'enregistre que les champs modifiés, y compris ceux qu'on vide", () => {
    const before = { ...EMPTY_LODGING, address: 'A', wifiCode: 'x' };
    assert.deepEqual(lodgingChanges(before, { ...before, address: null, checkIn: '16 h' }), { address: null, checkIn: '16 h' });
  });
});
