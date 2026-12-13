import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';

import { db } from '../services/firebase/config';
import type { ShoppingUnit } from '../types/meal';
import { normalizeShoppingCategory, type ShoppingCategoryId, type ShoppingItem } from '../types/shopping';

function shoppingItemFromFirestore(id: string, data: Record<string, unknown>): ShoppingItem {
  return {
    id,
    manual: (data.manual as boolean) ?? false,
    done: (data.done as boolean) ?? false,
    assignedTo: (data.assignedTo as string | null) ?? null,
    category: normalizeShoppingCategory(data.category),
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
// vaut alors null. On écrit systématiquement le document complet (jamais un
// patch partiel) : les règles Firestore exigent que assignedTo/category
// soient présents (même à null), et un champ absent après un merge partiel
// sur un document tout juste créé ferait échouer la validation.
async function writeDerivedShoppingItemState(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null,
  patch: { done?: boolean; assignedTo?: string | null; category?: ShoppingCategoryId | null }
): Promise<void> {
  await setDoc(doc(db, 'trips', tripId, 'shoppingItems', itemId), {
    manual: false,
    done: patch.done ?? currentState?.done ?? false,
    assignedTo: patch.assignedTo !== undefined ? patch.assignedTo : (currentState?.assignedTo ?? null),
    category: patch.category !== undefined ? patch.category : (currentState?.category ?? null),
  });
}

export async function toggleShoppingItemDone(
  tripId: string,
  itemId: string,
  currentState: ShoppingItem | null
): Promise<void> {
  await writeDerivedShoppingItemState(tripId, itemId, currentState, { done: !(currentState?.done ?? false) });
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
  });
  return itemRef.id;
}

// L'appelant fournit l'objet complet (déjà disponible depuis la liste en
// direct) : pas de fusion partielle nécessaire pour un article manuel,
// contrairement aux articles dérivés.
export async function updateManualShoppingItem(
  tripId: string,
  itemId: string,
  item: Omit<ShoppingItem, 'id' | 'manual'>
): Promise<void> {
  await setDoc(doc(db, 'trips', tripId, 'shoppingItems', itemId), {
    manual: true,
    done: item.done,
    assignedTo: item.assignedTo,
    category: item.category,
    name: item.name,
    qty: item.qty,
    unit: item.unit,
  });
}

export async function deleteManualShoppingItem(tripId: string, itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'trips', tripId, 'shoppingItems', itemId));
}
