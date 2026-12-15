import { createContext, useContext } from 'react';

// La barre d'onglets d'un Moment flotte au-dessus du contenu, qui défile
// derrière elle (choix d'Anaïs, 2026-12-15). Sa hauteur réelle (mesurée
// par FloatingTabBar, marge de sécurité comprise) est partagée ici : les
// listes la réservent en bas pour que leur dernier élément remonte
// au-dessus de la barre. 0 hors des onglets.
export const TabBarSpaceContext = createContext(0);

export function useTabBarSpace(): number {
  return useContext(TabBarSpaceContext);
}
