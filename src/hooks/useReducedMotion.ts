import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// « Réduire les animations » du téléphone (iOS, Android, et
// prefers-reduced-motion sur le web) : les animations décoratives de l'app
// s'effacent alors devant un affichage direct. Valeur partagée et mise à
// jour en direct, pour ne pas réinterroger le système à chaque bouton.
let reducedMotion = false;
const listeners = new Set<(value: boolean) => void>();
let started = false;

function start() {
  if (started) return;
  started = true;
  const update = (value: boolean) => {
    reducedMotion = value;
    listeners.forEach((listener) => listener(value));
  };
  AccessibilityInfo.isReduceMotionEnabled()
    .then(update)
    .catch(() => {});
  AccessibilityInfo.addEventListener('reduceMotionChanged', update);
}

export function isReducedMotion(): boolean {
  start();
  return reducedMotion;
}

export function useReducedMotion(): boolean {
  start();
  const [value, setValue] = useState(reducedMotion);
  useEffect(() => {
    listeners.add(setValue);
    setValue(reducedMotion);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
