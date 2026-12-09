export const THEME_COLORS = {
  trafficRed: '#FF5F56',
  trafficYellow: '#FFBD2E',
  trafficGreen: '#27C93F',
  badgeStar: '#F59E0B',
  botPalette: [
    '#3478F6',
    '#47B5A5',
    '#F07228',
    '#E04444',
    '#8B6240',
    '#E67332',
    '#3875F6',
    '#DC3545',
    '#0A0A0A',
    '#4DC470',
  ],
  light: {
    primary: '#004AC6',
    onPrimary: '#FFFFFF',
    primaryContainer: '#2563EB',
    onPrimaryContainer: '#FFFFFF',
    secondary: '#006B5F',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#88F2E0',
    onSecondaryContainer: '#006F63',
    tertiary: '#943700',
    onTertiary: '#FFFFFF',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    background: '#F9F9F9',
    onBackground: '#1A1C1C',
    surface: '#F9F9F9',
    surfaceDim: '#DADADA',
    surfaceBright: '#FFFFFF',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#F3F3F3',
    surfaceContainer: '#EEEEEE',
    surfaceContainerHigh: '#E8E8E8',
    surfaceContainerHighest: '#E2E2E2',
    onSurface: '#1A1C1C',
    onSurfaceVariant: '#5D5F5F',
    outline: '#737686',
    outlineVariant: '#E2E2E2',
    inverseSurface: '#2F3131',
    inverseOnSurface: '#F1F1F1',
  },
  dark: {
    primary: '#B4C5FF',
    onPrimary: '#002A78',
    primaryContainer: '#2563EB',
    onPrimaryContainer: '#EEEFFF',
    secondary: '#6ED8C7',
    onSecondary: '#003731',
    background: '#121414',
    onBackground: '#E2E2E2',
    surface: '#161618',
    surfaceDim: '#121414',
    surfaceBright: '#38393A',
    surfaceContainerLowest: '#0C0F0F',
    surfaceContainerLow: '#1A1C1C',
    surfaceContainer: '#1E2020',
    surfaceContainerHigh: '#282A2B',
    surfaceContainerHighest: '#333535',
    onSurface: '#E2E2E2',
    onSurfaceVariant: '#AAABAB',
    outline: '#8D90A0',
    outlineVariant: '#434655',
    inverseSurface: '#E2E2E2',
    inverseOnSurface: '#2F3131',
  },
} as const;

export const THEME_RADII = {
  sm: '6px',
  default: '10px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  full: '9999px',
} as const;

export const THEME_SPACING = {
  gutterXs: '4px',
  gutterSm: '8px',
  gutterMd: '12px',
  gutterLg: '16px',
  gutterXl: '24px',
  sidebarW: '260px',
  inspectorW: '292px',
} as const;

export const THEME_TYPOGRAPHY = {
  fontFamily: {
    sans: 'var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    mono: 'var(--font-dm-mono), "DM Mono", ui-monospace, monospace',
  },
  scale: {
    headlineMd: { size: '20px', lineHeight: '26px', tracking: '-0.3px', weight: 600 },
    titleLg: { size: '16px', lineHeight: '22px', tracking: '-0.2px', weight: 600 },
    titleMd: { size: '14px', lineHeight: '20px', tracking: '-0.1px', weight: 600 },
    titleSm: { size: '13px', lineHeight: '18px', tracking: '0px', weight: 500 },
    bodyMd: { size: '14px', lineHeight: '20px', tracking: '0px', weight: 400 },
    bodySm: { size: '13px', lineHeight: '18px', tracking: '0px', weight: 400 },
    labelMd: { size: '12px', lineHeight: '16px', tracking: '0px', weight: 500 },
    labelSm: { size: '11px', lineHeight: '14px', tracking: '0.1px', weight: 500 },
    monoSm: { size: '12px', lineHeight: '16px', tracking: '0px', weight: 400 },
  },
} as const;

export const THEME_MOTION = {
  stateChangeMs: 150,
  surfaceEnterMs: 200,
  easeStateChange: [0.16, 1, 0.3, 1] as const,
  easeSurfaceEnter: [0.2, 0, 0, 1] as const,
} as const;

export function getDeterministicBotColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return THEME_COLORS.botPalette[hash % THEME_COLORS.botPalette.length];
}
