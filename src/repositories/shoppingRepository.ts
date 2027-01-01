import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';

import { db } from '../services/firebase/config';
import { changeStamp } from './changeStamp';
import type { ShoppingUnit } from '../types/meal';
import { normalizeShoppingCategory, type BoughtQty, type ShoppingCategoryId, type ShoppingItem } from '../types/shopping';

function shoppingItemFromFirestore(id: string, data: Record<string, unknown>): ShoppingItem {
  return {
    id,
    manual: (data.manual as boolean) ?? false,
    done: (data.done as boolean) ?? false,
    assignedTo: (data.assignedTo as string | null) ?? null,
    category: normalizeShoppingCategory(data.category),
    bought: (data.bought as BoughtQty | null) ?? null,
    name: (data.name as string | null) ?? null,
    qty: (data.qty as number | null) ?? null,
    unit: (data.unit as ShoppingUnit | null) ?? null,
  };
}

// Temps réel : plusieurs membres cochent/assignent en même temps pendant les
// courses (donnée réellement collaborative, cf. CLAUDE.md).
export function subscribeToShoppingItems(tripId: string, onChange: (items: ShoppingItem[]) => void): () => void {
  return onSnapshot(collection(db, 'trips', tripId, 'shoppingItems'), (snapshot) => {
    onChange(snapshot.docs.map((d) => shoppingItemFromFirestore(d.id, d.data())));
  });
}

// Un article "dérivé" (état d'un ingrédient identifié par sa clé nom+unité,
// voir ingredientKey()) peut ne pas encore avoir de document — currentState
// vaut alors null.
// - Pas encore de document : on le crée complet (les règles exigent
//   assignedTo/category présents, même à null).
// - Document existant : on n'écrit QUE le champ modifié. Courses à
//   plusieurs : si l'un coche un article pendant qu'un autre se l'attribue,
//   les deux changements sont gardés (réécrire le document entier depuis
//   l'état affiché effaçait le changement de l'autre).
async function writeDerivedShoppingItemState(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null,
  patch: { done?: boolean; bought?: BoughtQty | null; assignedTo?: string | null; category?: ShoppingCategoryId | null }
): Promise<void> {
  const ref = doc(db, 'trips', tripId, 'shoppingItems', itemId);
  const stamp = patch.assignedTo !== undefined ? changeStamp() : {};
  if (currentState) {
    try {
      await updateDoc(ref, { ...patch, ...stamp });
      return;
    } catch (error) {
      // L'état affiché peut exister sans document : rayon deviné d'après
      // le nom (computeShoppingLines, version 1.1.0). updateDoc échoue alors
      // et la coche ne faisait rien : on crée le document. Les règles sont
      // évaluées avant de savoir si le document existe : sans document, la
      // règle « update » (qui lit resource.data) répond « permission-denied »
      // et non « not-found ». Si le refus est réel, setDoc échouera aussi.
      const code = (error as { code?: string }).code;
      if (code !== 'not-found' && code !== 'permission-denied') throw error;
    }
  }
  await setDoc(ref, {
    manual: false,
    done: patch.done ?? currentState?.done ?? false,
    bought: patch.bought !== undefined ? patch.bought : (currentState?.bought ?? null),
    assignedTo: patch.assignedTo !== undefined ? patch.assignedTo : (currentState?.assignedTo ?? null),
    category: patch.category !== undefined ? patch.category : (currentState?.category ?? null),
    ...stamp,
  });
}

// patch : voir boughtPatch (coche et quantité achetée vont ensemble).
export async function setShoppingItemBought(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null,
  patch: { done: boolean; bought: BoughtQty | null }
): Promise<void> {
  await writeDerivedShoppingItemState(tripId, itemId, currentState, patch);
}

export async function assignShoppingItem(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null,
  assignedTo: string | null
): Promise<void> {
  await writeDerivedShoppingItemState(tripId, itemId, currentState, { assignedTo });
}

export async function setShoppingItemCategory(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null,
  category: ShoppingCategoryId | null
): Promise<void> {
  await writeDerivedShoppingItemState(tripId, itemId, currentState, { category });
}

export async function addManualShoppingItem(
  tripId: string,
  input: {
    name: string;
    qty: number;
    unit: ShoppingUnit;
    category?: ShoppingCategoryId | null;
    assignedTo?: string | null;
  }
): Promise<string> {
  const itemRef = doc(collection(db, 'trips', tripId, 'shoppingItems'));
  await setDoc(itemRef, {
    manual: true,
    done: false,
    assignedTo: input.assignedTo ?? null,
    category: input.category ?? null,
    name: input.name,
    qty: input.qty,
    unit: input.unit,
    ...changeStamp(),
  });
  return itemRef.id;
}

// N'écrit que les champs modifiés (voir plus haut) : cocher, attribuer ou
// renommer un même article à plusieurs ne s'écrase plus mutuellement.
export async function updateManualShoppingItem(
  tripId: string,
  itemId: string,
  patch: Partial<Omit<ShoppingItem, 'id' | 'manual'>>
): Promise<void> {
  await updateDoc(doc(db, 'trips', tripId, 'shoppingItems', itemId), {
    ...patch,
    ...(patch.assignedTo !== undefined ? changeStamp() : {}),
  });
}

export async function deleteManualShoppingItem(tripId: string, itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'trips', tripId, 'shoppingItems', itemId));
}
