import { CookingPot, PencilLine, ShoppingBasket, type LucideIcon } from 'lucide-react-native';

// Nouveautés par version, de la plus récente à la plus ancienne.
//
// À CHAQUE LIVRAISON : ajouter une entrée en tête de liste (id = numéro de
// version de app.json), avec ses textes dans whatsNew.releases.<id>.<key>
// (title + text) des fichiers fr/en. Les testeurs qui n'ont pas encore vu
// cette version la verront une fois, dans une fenêtre du bas, à l'ouverture
// de l'accueil. Une version sans nouveauté visible n'a pas besoin d'entrée.
export interface ReleaseItem {
  key: string;
  Icon: LucideIcon;
  color: string;
  background: string;
}

export interface Release {
  id: string;
  items: ReleaseItem[];
}

export const RELEASES: Release[] = [
  {
    id: '1.0',
    items: [
      { key: 'mealBounds', Icon: CookingPot, color: '#1E8A73', background: '#E4F5EE' },
      { key: 'tripDetails', Icon: PencilLine, color: '#9A6410', background: '#FBEEDB' },
      { key: 'aisleIcons', Icon: ShoppingBasket, color: '#7A5A2E', background: '#EADBC4' },
    ],
  },
];

export const LATEST_RELEASE_ID = RELEASES[0]?.id ?? null;
