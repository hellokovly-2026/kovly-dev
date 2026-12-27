import { useMemo, useRef } from 'react';

// Trie une liste une seule fois, à son arrivée, puis garde cet ordre tant
// que l'écran est ouvert : trier à chaque vote faisait partir la carte sous
// le doigt (retour d'Anaïs, 2026-12-27). Un élément ajouté entre-temps se
// place en haut. resetKey : refait le tri quand il change (ex. donnée du tri
// chargée après la liste).
export function useStableOrder<T extends { id: string }>(
  items: T[],
  compare: (a: T, b: T) => number,
  resetKey?: string | number | null
): T[] {
  const ranks = useRef(new Map<string, number>());
  const lastResetKey = useRef(resetKey);

  return useMemo(() => {
    if (lastResetKey.current !== resetKey) {
      lastResetKey.current = resetKey;
      ranks.current = new Map();
    }
    const known = ranks.current;
    const added = items.filter((item) => !known.has(item.id)).sort(compare);
    const kept = items.filter((item) => known.has(item.id)).sort((a, b) => known.get(a.id)! - known.get(b.id)!);
    const ordered = [...added, ...kept];
    ranks.current = new Map(ordered.map((item, index) => [item.id, index]));
    return ordered;
  }, [items, compare, resetKey]);
}
