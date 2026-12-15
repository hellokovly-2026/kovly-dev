import { LayoutAnimation, Platform, UIManager } from 'react-native';

import { isReducedMotion } from '../hooks/useReducedMotion';

// Anime le prochain changement de mise en page (section qui se déplie ou se
// replie, article coché) : les éléments glissent vers leur nouvelle place
// en ralentissant à la fin (« ease-out »), au lieu de sauter d'un coup
// (inspiration « 5 motion fixes », 2026-12-15). À appeler juste avant le
// changement d'état. Sans effet sur le web (react-native-web ne gère pas
// LayoutAnimation) et avec « Réduire les animations ».
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const EASE_OUT = {
  duration: 220,
  create: { type: LayoutAnimation.Types.easeOut, property: LayoutAnimation.Properties.opacity },
  update: { type: LayoutAnimation.Types.easeOut },
  delete: { type: LayoutAnimation.Types.easeOut, property: LayoutAnimation.Properties.opacity },
};

export function animateNextLayout(): void {
  if (Platform.OS === 'web' || isReducedMotion()) return;
  LayoutAnimation.configureNext(EASE_OUT);
}
