import { EMPTY_LODGING, type Lodging } from '../../types/lodging';

// Même limite que firestore.rules.
const MAX_URL_LENGTH = 2000;

// « Partager » depuis Airbnb ou Abritel copie souvent une phrase avec le
// lien dedans : on ne garde que le lien. Accepte aussi « airbnb.fr/… ».
export function normalizeListingUrl(input: string): string | null {
  const text = input.trim();
  const embedded = /https?:\/\/\S+/i.exec(text)?.[0];
  const candidate = embedded ?? (/^[^\s:/]+\.[^\s]+$/.test(text) ? `https://${text}` : null);
  if (!candidate || candidate.length > MAX_URL_LENGTH) return null;
  return /^https?:\/\/[^\s/?#]+\.[^\s/?#.]{2,}([/?#]\S*)?$/i.test(candidate)
    ? candidate.replace(/^https?/i, (scheme) => scheme.toLowerCase())
    : null;
}

// « airbnb.fr » : le site de l'annonce, plutôt qu'une longue adresse.
export function listingHost(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0];
}

// L'app de cartes du téléphone ; Google Maps dans le navigateur ailleurs.
export function mapsUrl(address: string, platform: string): string {
  const query = encodeURIComponent(address);
  if (platform === 'ios') return `https://maps.apple.com/?q=${query}`;
  if (platform === 'android') return `geo:0,0?q=${query}`;
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function isLodgingEmpty(lodging: Lodging | null): boolean {
  return !lodging || Object.values(lodging).every((value) => !value);
}

// Seuls les champs modifiés sont enregistrés : si deux personnes remplissent
// la fiche en même temps, l'une n'efface pas ce que l'autre vient d'écrire.
export function lodgingChanges(before: Lodging, after: Lodging): Partial<Lodging> {
  const keys = Object.keys(EMPTY_LODGING) as (keyof Lodging)[];
  return Object.fromEntries(keys.filter((key) => before[key] !== after[key]).map((key) => [key, after[key]]));
}
