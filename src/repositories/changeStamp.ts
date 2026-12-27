import { serverTimestamp } from 'firebase/firestore';

import { auth } from '../services/firebase/config';

// Qui vient de changer un créneau, les cuisiniers ou l'attribution d'un
// article : sert au serveur à ne pas notifier la personne de ce qu'elle fait
// elle-même. changedAt prouve que le nom date bien de ce changement-là (une
// version plus ancienne de l'app ne met à jour ni l'un ni l'autre).
export function changeStamp(): Record<string, unknown> {
  const uid = auth.currentUser?.uid;
  return uid ? { changedBy: uid, changedAt: serverTimestamp() } : {};
}
