import type { TextStyle, ViewStyle } from 'react-native';

import type { AccentKey, PaletteKey } from '@/domain/models';

export type ColorScheme = 'light' | 'dark';

export interface ColorTokens {
  /** The desk the pages lie on: warm grey (light) or espresso (dark). */
  background: string;
  /**
   * Pro themes only: the gradient painted over `background` behind every
   * screen. It fades into `background` by the bottom, so bars and footers
   * filled with `background` still match it there.
   */
  backdrop?: string;
  /** Pages and cards. */
  surface: string;
  /** Chips, progress tracks, round buttons. */
  surfaceMuted: string;
  border: string;
  text: string;
  /** Supporting text. 4.5:1 or better on background, surface, muted and accent tints. */
  textSecondary: string;
  /** Icons, dividers and placeholders only: too light for text. */
  textTertiary: string;
  /** The ink colour: the rings on pages, the snackbar. */
  inverse: string;
  onInverse: string;
  danger: string;
  /** Text on `danger`, e.g. an overdue page's strip. */
  onDanger: string;
  ripple: string;
  /** Soft drop shadow for pages and cards; dark mode uses borders instead. */
  cardShadow: ViewStyle['boxShadow'];
  /** Text and icons on a page's photo, over `photoScrim`. */
  onPhoto: string;
  /** The fade over a photo that keeps `onPhoto` text readable: darker towards the bottom. */
  photoScrim: string;
  /** The same, darker towards the left, for the wide Next up page. */
  photoScrimSide: string;
  /** Under a shared picture's words: the photo fades into this, shaded with the item's colour. */
  photoPosterBase: string;
  /** The shadow under text on photos. */
  photoTextShadow: string;
  /** Progress tracks on photos. */
  photoTrack: string;
}

/** Text and fades on cover photos: the same in every theme. */
export const photoColors = {
  onPhoto: '#FFFFFF',
  photoScrim: 'linear-gradient(180deg, rgba(0, 0, 0, 0.30) 0%, rgba(0, 0, 0, 0.62) 100%)',
  photoScrimSide: 'linear-gradient(90deg, rgba(0, 0, 0, 0.66) 0%, rgba(0, 0, 0, 0.38) 55%, rgba(0, 0, 0, 0.12) 100%)',
  photoPosterBase: '#0B0A0A',
  photoTextShadow: 'rgba(0, 0, 0, 0.45)',
  photoTrack: 'rgba(255, 255, 255, 0.32)',
} as const;

/** The user's highlight colour (Settings → Accent). */
export interface AccentTokens {
  /** Buttons, selected chips and tabs, today's date, highlights. 4.5:1 or better on every background. */
  strong: string;
  /** Secondary fills. */
  soft: string;
  /** Backgrounds of highlighted cards and the active tab. */
  tint: string;
  /** Text on `strong`. */
  onStrong: string;
}

export interface PaletteSwatch {
  /** Icon badge and card background. */
  tint: string;
  /** Selected states. */
  accent: string;
  /** Icons on `tint` or `accent`. */
  ink: string;
  /** The coloured strip at the top of a page. */
  strip: string;
  /** Text and icons on `strip`. 4.5:1 or better. */
  onStrip: string;
}

const light: ColorTokens = {
  background: '#EDE9E2',
  surface: '#FFFDFA',
  surfaceMuted: '#E3DED5',
  border: '#DAD4C9',
  text: '#1C1B22',
  textSecondary: '#5F5C66',
  textTertiary: '#9A96A0',
  inverse: '#1C1B22',
  onInverse: '#FFFDFA',
  danger: '#B3261E',
  onDanger: '#FFFDFA',
  ripple: 'rgba(28, 27, 34, 0.08)',
  cardShadow: '0px 1px 1px rgba(0, 0, 0, 0.04), 0px 12px 22px -14px rgba(42, 30, 18, 0.33)',
  ...photoColors,
};

const dark: ColorTokens = {
  background: '#181411',
  surface: '#231E1A',
  surfaceMuted: '#2F2823',
  border: '#3A322C',
  text: '#F4EDE3',
  textSecondary: '#B3A89C',
  textTertiary: '#7F756B',
  inverse: '#F4EDE3',
  onInverse: '#181411',
  danger: '#F2B8B5',
  onDanger: '#181411',
  ripple: 'rgba(244, 237, 227, 0.10)',
  cardShadow: undefined,
  ...photoColors,
};

export const colors: Record<ColorScheme, ColorTokens> = { light, dark };

export const accents: Record<ColorScheme, Record<AccentKey, AccentTokens>> = {
  light: {
    terracotta: { strong: '#A24C31', soft: '#E3A68B', tint: '#F6E2D8', onStrong: '#FFFFFF' },
    sage: { strong: '#4F6B50', soft: '#A9BFA3', tint: '#E3EBDD', onStrong: '#FFFFFF' },
    sky: { strong: '#3A6888', soft: '#9EC0D6', tint: '#DFEAF2', onStrong: '#FFFFFF' },
    lavender: { strong: '#6E58A3', soft: '#C3B5E3', tint: '#ECE6F6', onStrong: '#FFFFFF' },
    clay: { strong: '#7D5B48', soft: '#CDB2A0', tint: '#F0E5DC', onStrong: '#FFFFFF' },
  },
  dark: {
    terracotta: { strong: '#EC9F7F', soft: '#A35E45', tint: '#3B2720', onStrong: '#181411' },
    sage: { strong: '#AAC7A3', soft: '#5E7A5B', tint: '#253024', onStrong: '#181411' },
    sky: { strong: '#9DC5DF', soft: '#4E7590', tint: '#1F2B34', onStrong: '#181411' },
    lavender: { strong: '#C4B3EB', soft: '#6F5F99', tint: '#2B2537', onStrong: '#181411' },
    clay: { strong: '#DAB9A4', soft: '#87695A', tint: '#322722', onStrong: '#181411' },
  },
};

/** Item colours (events, activities, categories). */
export const palette: Record<ColorScheme, Record<PaletteKey, PaletteSwatch>> = {
  light: {
    coral: { tint: '#F6E3DB', accent: '#E8B9A7', ink: '#9A4F36', strip: '#C2452D', onStrip: '#FFFDFA' },
    lavender: { tint: '#ECE7F3', accent: '#DAD2E7', ink: '#5E4E86', strip: '#6A4BC4', onStrip: '#FFFDFA' },
    sage: { tint: '#E5ECDF', accent: '#D3E0CC', ink: '#3F6B4E', strip: '#3D7A4E', onStrip: '#FFFDFA' },
    sand: { tint: '#F3EAD8', accent: '#E5D3AE', ink: '#7A5E26', strip: '#8F6514', onStrip: '#FFFDFA' },
    sky: { tint: '#E1ECF2', accent: '#C5DAE6', ink: '#2F5F7A', strip: '#2C6FB8', onStrip: '#FFFDFA' },
    rose: { tint: '#F4E2E5', accent: '#E6C3C9', ink: '#8E3F4E', strip: '#BD3D6B', onStrip: '#FFFDFA' },
    butter: { tint: '#F5EFD2', accent: '#E9DDA2', ink: '#6E6020', strip: '#F2C230', onStrip: '#1C1B22' },
    mint: { tint: '#DFF0EA', accent: '#BFE0D4', ink: '#2C6A57', strip: '#1D7D5C', onStrip: '#FFFDFA' },
    peach: { tint: '#F8E6DA', accent: '#EFC9AE', ink: '#93532C', strip: '#B55A22', onStrip: '#FFFDFA' },
    stone: { tint: '#ECE7E0', accent: '#D9D2C7', ink: '#5A544C', strip: '#5C5751', onStrip: '#FFFDFA' },
  },
  dark: {
    coral: { tint: '#3A2A25', accent: '#5C4037', ink: '#E8B9A7', strip: '#F08F76', onStrip: '#181411' },
    lavender: { tint: '#2D2936', accent: '#474057', ink: '#CFC4E3', strip: '#B7A3EE', onStrip: '#181411' },
    sage: { tint: '#243028', accent: '#374A3D', ink: '#B9D3C0', strip: '#8FC79C', onStrip: '#181411' },
    sand: { tint: '#352F22', accent: '#524833', ink: '#E2CFA6', strip: '#E2C07C', onStrip: '#181411' },
    sky: { tint: '#22303A', accent: '#344A59', ink: '#B5D0E1', strip: '#8DBDEB', onStrip: '#181411' },
    rose: { tint: '#3A262B', accent: '#573A41', ink: '#E6BCC4', strip: '#EE9DBB', onStrip: '#181411' },
    butter: { tint: '#34311F', accent: '#504B2E', ink: '#E4D795', strip: '#EBD36E', onStrip: '#181411' },
    mint: { tint: '#1F332D', accent: '#2F4E44', ink: '#AEDCCB', strip: '#80D3B3', onStrip: '#181411' },
    peach: { tint: '#3B2C22', accent: '#5A4232', ink: '#EEC3A4', strip: '#F2AE80', onStrip: '#181411' },
    stone: { tint: '#2E2A26', accent: '#46403A', ink: '#D2CBC1', strip: '#CFC8BE', onStrip: '#181411' },
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** `page`: the calendar pages on Home and the detail screens. */
export const radii = { card: 20, page: 16, row: 16, button: 14, chip: 999 } as const;

/** Horizontal padding of every screen. */
export const screenPadding = 20;

/**
 * Bricolage Grotesque for numbers (a condensed extra bold, so big counts fit on
 * a page) and titles (a slightly narrow bold); DM Sans for everything else. The
 * two Bricolage files are static cuts of Google's variable font, in
 * assets/fonts. One family name per weight, because Android ignores fontWeight
 * for custom fonts.
 */
export const fonts = {
  numbers: 'BricolageGrotesque_CondensedExtraBold',
  titles: 'BricolageGrotesque_TitleBold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansSemibold: 'DMSans_600SemiBold',
  /** Instrument Serif, for Day Counter Pro's headlines only. */
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
} as const;

/**
 * Day Counter Pro's paywall: always dark espresso with the terracotta accent,
 * whatever the app's theme and accent, so it looks the same to everyone.
 * Text colours are 4.5:1 or better on `background` and `row`.
 */
export const proColors = {
  background: '#15110E',
  /** The warm light behind the widgets. */
  glow: 'radial-gradient(closest-side, rgba(236, 159, 127, 0.2), rgba(236, 159, 127, 0.06) 55%, rgba(236, 159, 127, 0) 100%)',
  row: '#1A1512',
  rowSelected: '#231B17',
  border: 'rgba(255, 235, 220, 0.12)',
  ringSelected: 'linear-gradient(135deg, #F6C3AA, #C2603F)',
  text: '#F4EDE3',
  body: '#D8CEC2',
  secondary: '#A89C90',
  accent: '#EC9F7F',
  onAccent: '#2A130B',
  button: 'linear-gradient(180deg, #F4B79A 0%, #E58A66 55%, #D9754F 100%)',
  buttonShadow: '0px 10px 24px rgba(229, 138, 102, 0.26)',
  sheen: 'linear-gradient(100deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.5) 50%, rgba(255, 255, 255, 0) 100%)',
  table: 'rgba(255, 255, 255, 0.03)',
  proColumn: 'rgba(236, 159, 127, 0.1)',
  divider: 'rgba(255, 255, 255, 0.07)',
  closeFill: 'rgba(255, 255, 255, 0.05)',
  shadow: 'rgba(0, 0, 0, 0.8)',
} as const;

export type TextVariant =
  | 'kicker'
  | 'stripLabel'
  | 'display'
  | 'heading'
  | 'counterHero'
  | 'counter'
  | 'counterMedium'
  | 'counterSmall'
  | 'title'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption';

/**
 * Line heights of the numbers are about their size: the digits have no
 * descenders, and a tight box keeps the unit close underneath.
 */
export const typography: Record<TextVariant, { style: TextStyle; maxFontSizeMultiplier?: number }> = {
  /** Small lines above titles and sections: 'Friday', 'Upcoming'. */
  kicker: { style: { fontFamily: fonts.sansSemibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.2 }, maxFontSizeMultiplier: 1.6 },
  /** The date or label on a page's coloured strip: 'FRI 22 JAN'. */
  stripLabel: {
    style: { fontFamily: fonts.sansSemibold, fontSize: 12, lineHeight: 16, letterSpacing: 0.9, textTransform: 'uppercase' },
    maxFontSizeMultiplier: 1.3,
  },
  /** Screen titles. */
  display: { style: { fontFamily: fonts.titles, fontSize: 38, lineHeight: 44, letterSpacing: -0.4 }, maxFontSizeMultiplier: 1.4 },
  heading: { style: { fontFamily: fonts.titles, fontSize: 26, lineHeight: 31, letterSpacing: -0.2 }, maxFontSizeMultiplier: 1.5 },
  /** The day count on an item's own screen. */
  counterHero: { style: { fontFamily: fonts.numbers, fontSize: 150, lineHeight: 150, letterSpacing: -1.5 }, maxFontSizeMultiplier: 1.1 },
  /** The day count on Next up. */
  counter: { style: { fontFamily: fonts.numbers, fontSize: 96, lineHeight: 96, letterSpacing: -1 }, maxFontSizeMultiplier: 1.15 },
  /** Day counts on pages. */
  counterMedium: { style: { fontFamily: fonts.numbers, fontSize: 64, lineHeight: 64, letterSpacing: -0.6 }, maxFontSizeMultiplier: 1.2 },
  /** Small day counts and stats. */
  counterSmall: { style: { fontFamily: fonts.numbers, fontSize: 32, lineHeight: 34, letterSpacing: -0.3 }, maxFontSizeMultiplier: 1.3 },
  title: { style: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22 } },
  body: { style: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 } },
  bodyStrong: { style: { fontFamily: fonts.sansSemibold, fontSize: 15, lineHeight: 22 } },
  label: { style: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 18 } },
  caption: { style: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 } },
};
