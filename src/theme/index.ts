// Système de design partagé — identité "vacances/jaune" de vacances-copains
// (fond crème, texte marine, accent orange corail) modernisée : hiérarchie
// typographique claire, coins arrondis, palette d'accents issue de
// references/vacances-copains/App.jsx (voir aussi MEMBER_COLORS dans
// src/types/trip.ts pour la palette complète des 10 couleurs membres).
//
// Revue UX 2026-12-13 (REVUE_UX.md) : couleurs sémantiques complètes pour ne
// plus écrire de valeurs en dur dans les composants, et corail "primary"
// assombri pour que texte blanc sur bouton et liens corail atteignent 4,5:1.
export const colors = {
  background: '#FAF4E8',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EADA',
  textPrimary: '#22304A',
  textSecondary: '#5B6B85',
  border: '#E9DFCB',
  // Boutons, liens, sélection : 5,0:1 avec du blanc, 4,6:1 sur le fond crème.
  primary: '#C2461F',
  primaryPressed: '#A63B1A',
  // Corail d'origine, plus vif : surfaces décoratives et icônes uniquement,
  // jamais derrière ou comme couleur de texte (3,7:1 avec du blanc).
  brand: '#E4572E',
  // Fond rosé des éléments actifs (onglet sélectionné, pastilles d'icône).
  primarySoft: '#FDE6DD',
  // Rouge brique chaud (6,5:1 avec du blanc), accordé au crème et au corail.
  danger: '#B3261E',
  dangerSoft: '#FBE9E7',
  success: '#1E8A73',
  successSoft: '#E4F5EE',
  warning: '#9A6410',
  warningSoft: '#FBEEDB',
  info: '#3B6EA5',
  // Sur fond marine (jour sélectionné, en-tête du calendrier).
  primaryOnDark: '#F08A66',
  textOnDarkMuted: '#C9D2E3',
  successOnDark: '#6FD6BC',
  // Voile derrière les feuilles du bas et fenêtres.
  overlay: 'rgba(34, 48, 74, 0.45)',
  shadow: '#22304A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radii = {
  sm: 10,
  md: 18,
  lg: 24,
  full: 999,
} as const;

// Échelle 12 / 13 / 15 / 17 / 19 / 26. 12 est le plancher de lecture (seuls
// les libellés de la barre d'onglets et les heures du calendrier descendent
// à 11). Interlignage ≈ 1,4 sur les textes longs.
export const typography = {
  h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.3, lineHeight: 32 },
  h2: { fontSize: 19, fontWeight: '700', lineHeight: 24 },
  title: { fontSize: 17, fontWeight: '700', lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 21 },
  bodyMedium: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '500' },
  label: { fontSize: 12, fontWeight: '600' },
} as const;

// Taille minimale d'une zone tactile (44 pt iOS ; Android recommande 48 dp).
// Titre de section d'un formulaire : en corail, pour structurer la page
// pendant que les choix eux-mêmes restent neutres.
export const sectionLabelStyle = {
  fontSize: 13,
  lineHeight: 18,
  fontWeight: '700' as const,
  color: colors.primary,
};

export const TOUCH_TARGET = 44;

// Durées d'animation partagées (ms).
export const motion = {
  fast: 150,
  normal: 250,
} as const;

// Couleur de texte lisible (blanc ou marine) sur un fond coloré : choisit
// celle qui contraste le plus, pour les pastilles de catégorie, avatars et
// blocs du calendrier dont la couleur vient des données.
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function readableTextOn(background: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return colors.surface;
  const bg = luminance(background);
  const contrastWhite = 1.05 / (bg + 0.05);
  const contrastNavy = (bg + 0.05) / (luminance(colors.textPrimary) + 0.05);
  return contrastWhite >= contrastNavy ? colors.surface : colors.textPrimary;
}
