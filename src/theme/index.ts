// Système de design partagé — identité "vacances/jaune" de vacances-copains
// (fond crème, texte marine, accent orange corail) modernisée : hiérarchie
// typographique claire, coins arrondis, palette d'accents issue de
// references/vacances-copains/App.jsx (voir aussi MEMBER_COLORS dans
// src/types/trip.ts pour la palette complète des 10 couleurs membres).
export const colors = {
  background: '#FAF4E8',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EADA',
  textPrimary: '#22304A',
  textSecondary: '#5B6B85',
  border: '#E9DFCB',
  primary: '#E4572E',
  primaryPressed: '#C74A24',
  danger: '#D6336C',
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

export const typography = {
  h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.3 },
  h2: { fontSize: 19, fontWeight: '700' },
  body: { fontSize: 15, fontWeight: '400' },
  bodyMedium: { fontSize: 15, fontWeight: '600' },
  caption: { fontSize: 13, fontWeight: '500' },
} as const;
