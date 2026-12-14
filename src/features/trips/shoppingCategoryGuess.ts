import type { ShoppingCategoryId } from '../../types/shopping';

// Rayon proposé à partir du nom d'un ingrédient (« Farine » → Épicerie,
// « Beurre » → Frais…). Ce n'est qu'une suggestion : un rayon choisi à la
// main, sur l'ingrédient ou dans les Courses, passe toujours avant. Sans
// mot connu, l'article reste « Non catégorisé ».
//
// L'ordre compte : les rayons les plus précis d'abord (« jus d'orange » est
// une boisson avant d'être un fruit, « crème fraîche » un produit frais,
// « lait de coco » de l'épicerie avant d'être du lait).
const RULES: { category: ShoppingCategoryId; words: string[] }[] = [
  {
    category: 'epicerie',
    words: ['lait de coco', 'creme de coco', 'coulis de tomate', 'concentre de tomate', 'tomates concassees', 'tomates pelees', 'sauce tomate', 'pate a tartiner', 'bouillon', 'cube'],
  },
  {
    category: 'boissons',
    words: ['jus', 'vin', 'biere', 'eau', 'soda', 'cidre', 'champagne', 'limonade', 'sirop', 'rhum', 'pastis', 'whisky', 'vodka', 'cafe', 'the', 'tisane', 'juice', 'wine', 'beer', 'water', 'coffee', 'tea'],
  },
  {
    category: 'surgeles',
    words: ['surgele', 'glace', 'sorbet', 'frozen', 'ice cream'],
  },
  {
    category: 'frais',
    words: ['beurre', 'creme', 'lait', 'yaourt', 'yogourt', 'fromage', 'mozzarella', 'mozza', 'parmesan', 'comte', 'emmental', 'gruyere', 'chevre', 'feta', 'ricotta', 'mascarpone', 'burrata', 'raclette', 'reblochon', 'camembert', 'brie', 'oeuf', 'pate brisee', 'pate feuilletee', 'pate sablee', 'pate a pizza', 'jambon', 'lardon', 'chorizo', 'saucisson', 'butter', 'cream', 'milk', 'yogurt', 'cheese', 'egg', 'ham', 'bacon'],
  },
  {
    category: 'viande',
    words: ['viande', 'boeuf', 'veau', 'porc', 'agneau', 'poulet', 'dinde', 'canard', 'lapin', 'steak', 'escalope', 'saucisse', 'merguez', 'roti', 'cote', 'filet mignon', 'hache', 'beef', 'pork', 'chicken', 'lamb', 'turkey', 'sausage', 'meat'],
  },
  {
    category: 'poisson',
    words: ['poisson', 'saumon', 'thon', 'cabillaud', 'colin', 'merlu', 'truite', 'sardine', 'maquereau', 'crevette', 'moule', 'huitre', 'calamar', 'gambas', 'noix de saint', 'fish', 'salmon', 'tuna', 'cod', 'shrimp', 'prawn', 'mussel'],
  },
  {
    category: 'epicerie',
    words: ['farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'moutarde', 'mayonnaise', 'ketchup', 'pate', 'pates', 'spaghetti', 'tagliatelle', 'penne', 'fusilli', 'lasagne', 'riz', 'semoule', 'quinoa', 'lentille', 'pois chiche', 'haricots rouges', 'levure', 'chocolat', 'cacao', 'vanille', 'cannelle', 'epice', 'curry', 'paprika', 'cumin', 'herbes de provence', 'miel', 'confiture', 'cereales', 'biscuit', 'gateau sec', 'pain', 'chapelure', 'amande', 'noisette', 'noix', 'pignon', 'raisin sec', 'conserve', 'sauce', 'pesto', 'olive', 'cornichon', 'flour', 'sugar', 'salt', 'pepper', 'oil', 'vinegar', 'mustard', 'pasta', 'rice', 'yeast', 'baking', 'chocolate', 'honey', 'bread'],
  },
  {
    category: 'fruits_legumes',
    words: ['pomme de terre', 'pommes de terre', 'patate', 'tomate', 'oignon', 'echalote', 'ail', 'carotte', 'courgette', 'aubergine', 'poivron', 'concombre', 'salade', 'laitue', 'roquette', 'epinard', 'chou', 'brocoli', 'poireau', 'celeri', 'champignon', 'haricot', 'petit pois', 'radis', 'betterave', 'potiron', 'courge', 'butternut', 'avocat', 'basilic', 'persil', 'coriandre', 'menthe', 'ciboulette', 'thym', 'romarin', 'citron', 'orange', 'pomme', 'poire', 'banane', 'fraise', 'framboise', 'myrtille', 'abricot', 'peche', 'prune', 'cerise', 'melon', 'pasteque', 'raisin', 'kiwi', 'ananas', 'mangue', 'fruit', 'legume', 'potato', 'tomato', 'onion', 'garlic', 'carrot', 'lettuce', 'spinach', 'mushroom', 'lemon', 'lime', 'apple', 'banana', 'strawberry', 'herb', 'basil', 'parsley'],
  },
  {
    category: 'maison',
    words: ['papier', 'essuie', 'sopalin', 'serviette', 'eponge', 'liquide vaisselle', 'lessive', 'sac poubelle', 'aluminium', 'film', 'allumette', 'bougie', 'charbon', 'gobelet', 'assiette en carton', 'paper', 'napkin', 'sponge', 'trash bag', 'foil'],
  },
];

const DIACRITICS_PATTERN = /[̀-ͯ]/g;

function normalize(value: string): string {
  return ` ${value
    .toLowerCase()
    .normalize('NFD')
    .replace(DIACRITICS_PATTERN, '')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z]+/g, ' ')
    .trim()} `;
}

// Un mot de la liste doit commencer un mot du nom (« oeufs » contient
// « oeuf », « tomates » contient « tomate »), pour éviter qu'« ail » ne
// reconnaisse « paille » ou « the » « thon ».
export function guessShoppingCategory(name: string): ShoppingCategoryId | null {
  const normalized = normalize(name);
  if (normalized.trim().length < 2) return null;
  for (const rule of RULES) {
    for (const word of rule.words) {
      const index = normalized.indexOf(` ${word}`);
      if (index === -1) continue;
      // « the » ne doit reconnaître que « thé », pas « thon » : les mots
      // de 1 ou 2 lettres doivent être entiers, les autres peuvent
      // prendre un pluriel.
      const after = normalized.charAt(index + word.length + 1);
      if (after === ' ' || (word.length >= 3 && /[sx]/.test(after) && normalized.charAt(index + word.length + 2) === ' ')) {
        return rule.category;
      }
    }
  }
  return null;
}
