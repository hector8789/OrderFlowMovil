export const colors = {
  background: '#EEF1F0',
  surface: '#FFFFFF',
  text: '#12211E',
  textMuted: '#55655F',
  border: '#D3DAD7',
  primary: '#0B5D4E',
  onPrimary: '#FFFFFF',
  primarySoft: '#DCEBE6',
  warning: '#7A4A00',
  warningSoft: '#FCEBCB',
  danger: '#A3271B',
  dangerSoft: '#FADFDB',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12 } as const;

/** Tamaño táctil mínimo recomendado para usar la app con una mano. */
export const TOUCH_SIZE = 44;
