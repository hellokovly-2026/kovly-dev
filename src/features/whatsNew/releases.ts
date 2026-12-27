import {
  Bell,
  CalendarDays,
  Camera,
  ChefHat,
  CookingPot,
  ListChecks,
  PencilLine,
  Plus,
  Rows3,
  Share2,
  ShoppingBasket,
  SunMoon,
  ThumbsUp,
  Users,
  type LucideIcon,
} from 'lucide-react-native';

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
    id: '1.4',
    items: [
      { key: 'notifications', Icon: Bell, color: '#C2461F', background: '#FDE6DD' },
      { key: 'removeVote', Icon: ThumbsUp, color: '#1E8A73', background: '#E4F5EE' },
      { key: 'proposeButton', Icon: PencilLine, color: '#3B6EA5', background: '#E3ECF6' },
    ],
  },
  {
    id: '1.3',
    items: [
      { key: 'recipePhoto', Icon: Camera, color: '#C2461F', background: '#FDE6DD' },
      { key: 'recipeFirst', Icon: ChefHat, color: '#9A6410', background: '#FBEEDB' },
      { key: 'whoVoted', Icon: ThumbsUp, color: '#1E8A73', background: '#E4F5EE' },
      { key: 'members', Icon: Users, color: '#3B6EA5', background: '#E3ECF6' },
    ],
  },
  {
    id: '1.2',
    items: [
      { key: 'mealPeriod', Icon: SunMoon, color: '#9A6410', background: '#FBEEDB' },
      { key: 'ingredientLine', Icon: Rows3, color: '#C2461F', background: '#FDE6DD' },
      { key: 'centerPlus', Icon: Plus, color: '#3B6EA5', background: '#E3ECF6' },
      { key: 'shoppingFixed', Icon: ListChecks, color: '#1E8A73', background: '#E4F5EE' },
    ],
  },
  {
    id: '1.1',
    items: [
      { key: 'recipeImport', Icon: ChefHat, color: '#C2461F', background: '#FDE6DD' },
      { key: 'shoppingAisles', Icon: ShoppingBasket, color: '#7A5A2E', background: '#EADBC4' },
      { key: 'plannedMeal', Icon: CalendarDays, color: '#3B6EA5', background: '#E3ECF6' },
      { key: 'shareInvite', Icon: Share2, color: '#1E8A73', background: '#E4F5EE' },
    ],
  },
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
