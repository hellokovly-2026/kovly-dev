import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Platform } from 'react-native';

import { isReducedMotion } from '../hooks/useReducedMotion';

// Apparition « en cascade » d'un élément de liste : fondu et petite montée,
// chaque élément 40 ms après le précédent, plutôt que tout d'un coup
// (inspiration « 5 motion fixes », 2026-12-15). Seuls les premiers éléments
// sont décalés, pour qu'une longue liste ne mette pas des secondes à
// s'afficher ; un élément ajouté plus tard apparaît simplement en fondu.
// Avec « Réduire les animations », l'élément s'affiche directement.
const STAGGER_MS = 40;
const MAX_STAGGERED = 8;
const DURATION_MS = 260;
const OFFSET_Y = 8;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export default function FadeInItem({ index, children }: { index: number; children: ReactNode }) {
  const reduced = isReducedMotion();
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) return;
    Animated.timing(progress, {
      toValue: 1,
      duration: DURATION_MS,
      delay: Math.min(index, MAX_STAGGERED) * STAGGER_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
    // L'animation ne joue qu'à l'apparition de l'élément.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [OFFSET_Y, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
