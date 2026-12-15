import { useFocusEffect } from '@react-navigation/native';
import { createContext, useCallback, useContext, useEffect, useRef } from 'react';

// Bouton + central de la barre d'onglets (style « Center FAB », choix
// d'Anaïs, 2026-12-15) : il remplace les boutons « Proposer » flottants.
// Chaque onglet qui sait créer quelque chose déclare son action ici
// (useCreateAction) ; le + appelle celle de l'onglet affiché. Sur un onglet
// sans action propre (Planning, Dépenses), le + propose « Activité » ou
// « Repas » : on change d'onglet, puis l'action de cet onglet s'exécute
// dès qu'il est prêt (`pending`).
export type CreateTabName = 'Activities' | 'Meals';

export interface CreateActionRegistry {
  register: (tab: CreateTabName, handler: (() => void) | null) => void;
  // Exécute l'action de l'onglet, ou la garde en attente s'il n'est pas
  // encore monté (onglets chargés à la première visite).
  trigger: (tab: CreateTabName) => void;
  hasAction: (tab: string) => boolean;
  // Label du + pour l'onglet affiché (lecteurs d'écran).
  labels: Partial<Record<CreateTabName, string>>;
  setLabel: (tab: CreateTabName, label: string) => void;
}

export const CreateActionContext = createContext<CreateActionRegistry | null>(null);

export function useCreateActionRegistry(): CreateActionRegistry {
  const handlers = useRef<Partial<Record<CreateTabName, () => void>>>({});
  const pending = useRef<CreateTabName | null>(null);
  const labels = useRef<Partial<Record<CreateTabName, string>>>({});

  return useRef<CreateActionRegistry>({
    register(tab, handler) {
      if (handler) {
        handlers.current[tab] = handler;
        if (pending.current === tab) {
          pending.current = null;
          handler();
        }
      } else {
        delete handlers.current[tab];
      }
    },
    trigger(tab) {
      const handler = handlers.current[tab];
      if (handler) handler();
      else pending.current = tab;
    },
    hasAction(tab) {
      return tab === 'Activities' || tab === 'Meals';
    },
    labels: labels.current,
    setLabel(tab, label) {
      labels.current[tab] = label;
    },
  }).current;
}

// Dans un écran d'onglet : déclare ce que fait le + quand cet onglet est
// affiché. `handler` peut changer (ex. Repas / Courses) : on garde la
// dernière version.
export function useCreateAction(tab: CreateTabName, label: string, handler: () => void): void {
  const registry = useContext(CreateActionContext);
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    registry?.setLabel(tab, label);
  }, [registry, tab, label]);

  useFocusEffect(
    useCallback(() => {
      registry?.register(tab, () => latest.current());
      return undefined;
    }, [registry, tab])
  );

  useEffect(() => () => registry?.register(tab, null), [registry, tab]);
}
