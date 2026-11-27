/** Design tokens for Coiny. Values come from the approved mock-ups (Mock-up/prototip-html). */

export const lightColors = {
  bg: '#F6F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F2F4F7',
  border: '#EEF0F4',
  borderStrong: '#E4E7EC',
  text: '#101828',
  textMuted: '#667085',
  textSubtle: '#475467',
  textBody: '#344054',
  accent: '#6C5CE7',
  accentGradientEnd: '#4B3BC4',
  accentStrong: '#4535B8',
  accentSoft: '#F1EFFE',
  accentSoft2: '#ECEBFD',
  income: '#12B76A',
  incomeText: '#067647',
  expense: '#F04438',
  expenseText: '#D92D20',
  transfer: '#2E90FA',
  transferText: '#175CD3',
  warning: '#F79009',
  dark: '#101828',
  onDark: '#FFFFFF',
  onAccent: '#FFFFFF',
  scrim: 'rgba(16,24,40,0.45)',
  /** Hairline between rows inside a card. */
  divider: '#F2F4F7',
  /** Sheet grab handle, dashed outlines. */
  grabber: '#D0D5DD',
  /** Track behind the Cheltuială / Venit / Transfer tabs. */
  segmentTrack: '#E9EBF1',
  /** Selected segment of a SegmentedControl. */
  segmentActive: '#FFFFFF',
  expenseSoft: '#FDECEC',
  incomeSoft: '#E3F8EE',
  transferSoft: '#E4EFFF',
  /** Action text on the dark toast ("Anulează"). */
  toastAction: '#B7AEFA',
} as const;

export type ColorTokens = { [K in keyof typeof lightColors]: string };

export const darkColors: ColorTokens = {
  bg: '#0E0F13',
  surface: '#17181D',
  surfaceMuted: '#1F2027',
  border: '#24262E',
  borderStrong: '#2E3039',
  text: '#F2F4F7',
  textMuted: '#98A2B3',
  textSubtle: '#B0B8C6',
  textBody: '#D0D5DD',
  accent: '#7C6EF0',
  accentGradientEnd: '#4B3BC4',
  accentStrong: '#B7AEFA',
  accentSoft: '#25223F',
  accentSoft2: '#2B2748',
  income: '#32C27F',
  incomeText: '#47CD89',
  expense: '#F0645A',
  expenseText: '#F97066',
  transfer: '#53A1F5',
  transferText: '#84ADFF',
  warning: '#F7A43A',
  // Dark cards (net worth, toast) need to stand out from the near-black background.
  dark: '#23253A',
  onDark: '#FFFFFF',
  onAccent: '#FFFFFF',
  scrim: 'rgba(0,0,0,0.6)',
  divider: '#24262E',
  grabber: '#3A3D48',
  segmentTrack: '#1F2027',
  segmentActive: '#33364A',
  expenseSoft: '#3A1D1C',
  incomeSoft: '#14301F',
  transferSoft: '#172A44',
  toastAction: '#B7AEFA',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  screenX: 20,
} as const;

export const radius = {
  sm: 10,
  tile: 13,
  md: 16,
  card: 20,
  cardLg: 24,
  sheet: 28,
  pill: 999,
} as const;

export type FontWeight = '400' | '500' | '600' | '700' | '800';

export const fontFamily: Record<FontWeight, string> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
};

/** Type scale: [fontSize, weight, letterSpacing]. */
export const typography = {
  screenTitle: { fontSize: 24, weight: '700', letterSpacing: -0.48 },
  heroAmount: { fontSize: 34, weight: '800', letterSpacing: -0.68 },
  amountInput: { fontSize: 46, weight: '800', letterSpacing: -0.92 },
  sectionTitle: { fontSize: 15, weight: '600', letterSpacing: 0 },
  bodyStrong: { fontSize: 15, weight: '600', letterSpacing: 0 },
  body: { fontSize: 14, weight: '400', letterSpacing: 0 },
  bodyMedium: { fontSize: 14, weight: '500', letterSpacing: 0 },
  caption: { fontSize: 12, weight: '400', letterSpacing: 0 },
  captionMedium: { fontSize: 13, weight: '500', letterSpacing: 0 },
  tabLabel: { fontSize: 11, weight: '500', letterSpacing: 0 },
} as const satisfies Record<string, { fontSize: number; weight: FontWeight; letterSpacing: number }>;

export type TypographyVariant = keyof typeof typography;

export const sizes = {
  touchTarget: 44,
  iconTile: 40,
  categoryEmoji: 19,
  tabBarHeight: 64,
  fab: 56,
} as const;

export const shadows = {
  hero: {
    shadowColor: '#4B3BC4',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  fab: {
    shadowColor: '#6C5CE7',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
} as const;

export const motion = {
  sheetMs: 240,
  swipeMs: 200,
  pressScale: 0.96,
} as const;
