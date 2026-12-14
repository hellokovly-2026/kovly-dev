import { forwardRef } from 'react';
import { Pressable, StyleSheet, type PressableProps, type View } from 'react-native';

// Pressable avec retour visuel immédiat au toucher (opacité + très légère
// réduction, sans décaler la mise en page) et zone tactile élargie par
// défaut : un élément de 32 px de haut devient touchable sur 44 px (moins
// sur les côtés, pour ne pas empiéter sur une puce voisine). Revue UX
// 2026-12-13 (REVUE_UX.md, points 1 et 10) — à utiliser à la place de
// Pressable pour tout élément cliquable.
const DEFAULT_HIT_SLOP = { top: 6, bottom: 6, left: 4, right: 4 };

const Tappable = forwardRef<View, PressableProps>(function Tappable({ style, hitSlop, disabled, ...rest }, ref) {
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
  return (
    <Pressable
      ref={ref}
      {...rest}
      {...ariaState}
      disabled={disabled}
      hitSlop={hitSlop ?? DEFAULT_HIT_SLOP}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        state.pressed && !disabled && styles.pressed,
      ]}
    />
  );
});

export default Tappable;

const styles = StyleSheet.create({
  pressed: { opacity: 0.7, transform: [{ scale: 0.98 }] },
});
