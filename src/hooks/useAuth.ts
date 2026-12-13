import { onAuthStateChanged, type User } from 'firebase/auth';
import { create } from 'zustand';

import { auth } from '../services/firebase/config';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
}

const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  setUser: (user) => set({ user, isLoading: false }),
}));

// Écouteur global unique pour toute la durée de vie de l'app (contrairement
// aux onSnapshot Firestore par écran, ce listener d'auth n'a pas de raison
// d'être fermé/rouvert à la navigation).
let listenerStarted = false;
function ensureAuthListener(): void {
  if (listenerStarted) return;
  listenerStarted = true;
  onAuthStateChanged(auth, (user) => {
    useAuthStore.getState().setUser(user);
  });
}

export function useAuth(): { user: User | null; isLoading: boolean } {
  ensureAuthListener();
  // Deux sélecteurs séparés plutôt qu'un objet littéral : évite de créer une
  // nouvelle référence à chaque rendu (Zustand compare par égalité stricte).
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  return { user, isLoading };
}
