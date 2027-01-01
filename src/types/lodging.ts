// Infos du logement d'un Moment : un seul document, trips/{tripId}/info/lodging,
// réservé aux participants (code d'entrée, wifi) — contrairement au document
// du Moment, lisible par toute personne qui a le lien d'invitation.
export interface Lodging {
  photoUrl: string | null;
  listingUrl: string | null;
  address: string | null;
  // Texte libre : « À partir de 16 h ».
  checkIn: string | null;
  checkOut: string | null;
  wifiName: string | null;
  wifiCode: string | null;
  arrivalNotes: string | null;
}

export const EMPTY_LODGING: Lodging = {
  photoUrl: null,
  listingUrl: null,
  address: null,
  checkIn: null,
  checkOut: null,
  wifiName: null,
  wifiCode: null,
  arrivalNotes: null,
};
