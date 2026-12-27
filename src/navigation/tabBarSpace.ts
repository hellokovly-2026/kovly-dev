import { createContext, useContext, useEffect } from 'react';

// La barre d'onglets d'un Moment flotte au-dessus du contenu, qui défile
// derrière elle (choix d'Anaïs, 2026-12-15). Sa hauteur réelle (mesurée
// par FloatingTabBar, marge de sécurité comprise) est partagée ici : les
// listes la réservent en bas pour que leur dernier élément remonte
// au-dessus de la barre. 0 hors des onglets.
export const TabBarSpaceContext = createContext(0);

export function useTabBarSpace(): number {
  return useContext(TabBarSpaceContext);
}

// Pendant une saisie dans un onglet (nouveau repas, nouvelle activité), la
// barre disparaît : elle cachait le bouton « Proposer », et son + passait
// pour le bouton à toucher (retour d'Anaïs sur TestFlight, 2026-12-23).
export const HideTabBarContext = createContext<((hidden: boolean) => void) | null>(null);

export function useHideTabBar(): void {
  const setHidden = useContext(HideTabBarContext);
  useEffect(() => {
    setHidden?.(true);
    return () => setHidden?.(false);
  }, [setHidden]);
}
