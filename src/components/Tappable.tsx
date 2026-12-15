import { forwardRef, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type View,
} from 'react-native';

import { isReducedMotion } from '../hooks/useReducedMotion';

// Pressable avec retour visuel au toucher et zone tactile élargie par
// défaut : un élément de 32 px de haut devient touchable sur 44 px (moins
// sur les côtés, pour ne pas empiéter sur une puce voisine). Revue UX
// 2026-12-13 (REVUE_UX.md, points 1 et 10) — à utiliser à la place de
// Pressable pour tout élément cliquable.
//
// Le retour au toucher : l'élément se resserre à 96 % avec un ressort, puis
// revient avec un léger rebond (plus « vivant » qu'un changement sec,
// inspiration « 5 motion fixes », 2026-12-15). Avec « Réduire les
// animations », seule l'opacité change.
const DEFAULT_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 };
const PRESSED_SCALE = 0.96;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Toucher un bouton, une puce ou un champ date ferme le clavier (sinon il
// restait ouvert et masquait la suite du formulaire, ou la liste des dates
// à la création d'un Moment — retour d'Anaïs, 2026-12-15). keepKeyboard :
// pour un bouton qui vit DANS la saisie (effacer le champ…).
type TappableProps = PressableProps & { keepKeyboard?: boolean };

const Tappable = forwardRef<View, TappableProps>(function Tappable(
  { style, hitSlop, disabled, onPress, onPressIn, onPressOut, keepKeyboard = false, ...rest },
  ref
) {
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);

  // L'état (coché, sélectionné, déplié) est aussi passé en attributs aria :
  // sur le web, react-native-web ignore accessibilityState et les lecteurs
  // d'écran n'annonçaient ni les cases ni les filtres (tests par agents,
  // A-5). Un aria-* donné explicitement l'emporte.
  const state = rest.accessibilityState;
  const ariaState = state
    ? {
        'aria-checked': rest['aria-checked'] ?? state.checked,
        'aria-selected': rest['aria-selected'] ?? state.selected,
        'aria-expanded': rest['aria-expanded'] ?? state.expanded,
        'aria-busy': rest['aria-busy'] ?? state.busy,
      }
    : null;

  function handlePressIn(event: GestureResponderEvent) {
    setPressed(true);
    if (!disabled && !isReducedMotion()) {
      Animated.spring(scale, { toValue: PRESSED_SCALE, speed: 50, bounciness: 0, useNativeDriver: USE_NATIVE_DRIVER }).start();
    }
    onPressIn?.(event);
  }

  function handlePressOut(event: GestureResponderEvent) {
    setPressed(false);
    Animated.spring(scale, { toValue: 1, speed: 20, bounciness: 8, useNativeDriver: USE_NATIVE_DRIVER }).start();
    onPressOut?.(event);
  }

  function handlePress(event: GestureResponderEvent) {
    if (!keepKeyboard && Platform.OS !== 'web') Keyboard.dismiss();
    onPress?.(event);
  }

  const callbackState = { pressed, hovered: false } as PressableStateCallbackType;
  const baseStyle = typeof style === 'function' ? style(callbackState) : style;

  return (
    <AnimatedPressable
      ref={ref}
      {...rest}
      {...ariaState}
      disabled={disabled}
      hitSlop={hitSlop ?? DEFAULT_HIT_SLOP}
      onPress={onPress ? handlePress : undefined}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[baseStyle, { transform: [{ scale }] }, pressed && !disabled && { opacity: 0.85 }]}
    />
  );
});

export default Tappable;
