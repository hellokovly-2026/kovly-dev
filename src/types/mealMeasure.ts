import { KITCHEN_UNITS, type IngredientUnit, type KitchenUnit, type MealIngredient } from './meal';

// Cuillères et pincées dans Firestore. Les versions de l'app jusqu'à la
// 1.4.1 ne connaissent pas ces unités et afficheraient un texte
// incompréhensible : on leur laisse « 1 pièce », comme avant, et la vraie
// mesure est rangée à côté, dans `measure`.
export type StoredIngredient = MealIngredient & { measure?: { qty: number; unit: KitchenUnit } };

export function isKitchenUnit(unit: unknown): unit is KitchenUnit {
  return (KITCHEN_UNITS as readonly unknown[]).includes(unit);
}

export function encodeIngredient(ingredient: MealIngredient): StoredIngredient {
  const { measure: _old, ...rest } = ingredient as StoredIngredient;
  if (!isKitchenUnit(rest.unit)) return rest;
  return { ...rest, qty: 1, unit: 'pieces', measure: { qty: rest.qty, unit: rest.unit } };
}

// La mesure ne vaut que si « 1 pièce » n'a pas bougé : quelqu'un a pu
// changer la quantité ou l'unité depuis une ancienne version, et c'est alors
// son changement qui compte.
export function decodeIngredient(stored: StoredIngredient): MealIngredient {
  const { measure, ...rest } = stored;
  const isUntouched = rest.qty === 1 && (rest.unit as IngredientUnit) === 'pieces';
  if (!measure || !isUntouched || !isKitchenUnit(measure.unit) || !(measure.qty > 0)) return rest;
  return { ...rest, qty: measure.qty, unit: measure.unit };
}
