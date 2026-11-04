/**
 * ChamaPay colour tokens — dark navy/slate + emerald/teal.
 * Single dark-mode palette (the product's visual identity is dark navy/slate).
 * Centralise every colour here; do not scatter raw hex values through screens.
 */
export const colors = {
  // Surfaces
  background: '#0F172A', // deep navy / slate
  surface: '#1E293B', // slightly lighter slate (cards, sheets)
  surfaceElevated: '#0B1220', // raised dark surface
  surfaceHover: '#28364A',

  // Borders & dividers
  border: '#334155',
  borderSubtle: '#243247',

  // Text
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textInverse: '#0F172A', // text on emerald/primary

  // Brand & states
  primary: '#10B981', // emerald
  primaryDark: '#059669',
  teal: '#2DD4BF',
  warning: '#F59E0B',
  danger: '#F43F5E',
  success: '#10B981',
  info: '#38BDF8',

  // Inputs
  inputBackground: '#0B1220',
  inputBorder: '#334155',
  placeholder: '#64748B',

  // Overlays / misc
  overlay: 'rgba(2, 6, 23, 0.72)', // modal / sheet backdrop
  disabled: '#475569',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export type ColorToken = keyof typeof colors;
