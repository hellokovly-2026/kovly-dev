// Calculs du formulaire Android (FormScrollView), sans React Native pour
// pouvoir être testés (tests/keyboard-scroll.test.mts). Toutes les valeurs
// sont en points, mesurées depuis le haut de l'écran.

// Haut du clavier. screenY est le bas de la zone visible annoncé par
// Android ; s'il n'a pas tenu compte du clavier, sa hauteur prend le relais.
export function keyboardTopOf(screenY: number, keyboardHeight: number, screenHeight: number): number {
  return Math.min(screenY, screenHeight - keyboardHeight);
}

// Partie du formulaire cachée par le clavier. 0 quand Android a déjà réduit
// la fenêtre : on n'ajoute alors rien en trop.
export function hiddenHeight(viewBottom: number, keyboardTop: number): number {
  return Math.max(0, viewBottom - keyboardTop);
}

interface FieldPosition {
  fieldTop: number;
  fieldBottom: number;
  viewTop: number;
  viewBottom: number;
  keyboardTop: number;
  margin: number;
}

// De combien faire défiler (positif = vers le bas) pour que le champ soit
// visible entre le haut du formulaire et le clavier ; 0 s'il l'est déjà.
export function scrollToReveal({ fieldTop, fieldBottom, viewTop, viewBottom, keyboardTop, margin }: FieldPosition): number {
  const visibleBottom = Math.min(viewBottom, keyboardTop);
  if (fieldBottom + margin > visibleBottom) return fieldBottom + margin - visibleBottom;
  // Au-dessus du cadre : on redescend, sans repousser le bas sous le clavier.
  if (fieldTop < viewTop) return Math.max(fieldTop - margin - viewTop, fieldBottom + margin - visibleBottom);
  return 0;
}
