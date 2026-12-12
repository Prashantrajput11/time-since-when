import type { TextStyle, ViewStyle } from 'react-native';

import type { AccentKey, PaletteKey } from '@/domain/models';

export type ColorScheme = 'light' | 'dark';

export interface ColorTokens {
  /** Warm cream (light) or espresso (dark). */
  background: string;
  /** Cards. */
  surface: string;
  /** Chips, progress tracks, round buttons. */
  surfaceMuted: string;
  border: string;
  text: string;
  /** Supporting text. 4.5:1 or better on background, surface, muted and accent tints. */
  textSecondary: string;
  /** Icons, dividers and placeholders only: too light for text. */
  textTertiary: string;
  /** Selected chips: the ink colour, like a filled pill. */
  inverse: string;
  onInverse: string;
  danger: string;
  ripple: string;
  /** Soft drop shadow for cards; dark mode uses borders instead. */
  cardShadow: ViewStyle['boxShadow'];
}

/** The user's highlight colour (Settings → Accent). */
export interface AccentTokens {
  /** Big italic numbers, today's date, progress fills. 4.5:1 or better on every background. */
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
}

const light: ColorTokens = {
  background: '#F4EEE5',
  surface: '#FFFCF7',
  surfaceMuted: '#EBE3D7',
  border: '#E5DCCF',
  text: '#2B2521',
  textSecondary: '#6B6158',
  textTertiary: '#A3988C',
  inverse: '#2B2521',
  onInverse: '#FFFCF7',
  danger: '#B3261E',
  ripple: 'rgba(43, 37, 33, 0.08)',
  cardShadow: '0px 1px 2px rgba(74, 52, 32, 0.05), 0px 8px 24px rgba(74, 52, 32, 0.06)',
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
  ripple: 'rgba(244, 237, 227, 0.10)',
  cardShadow: undefined,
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
    coral: { tint: '#F6E3DB', accent: '#E8B9A7', ink: '#9A4F36' },
    lavender: { tint: '#ECE7F3', accent: '#DAD2E7', ink: '#5E4E86' },
    sage: { tint: '#E5ECDF', accent: '#D3E0CC', ink: '#3F6B4E' },
    sand: { tint: '#F3EAD8', accent: '#E5D3AE', ink: '#7A5E26' },
    sky: { tint: '#E1ECF2', accent: '#C5DAE6', ink: '#2F5F7A' },
    rose: { tint: '#F4E2E5', accent: '#E6C3C9', ink: '#8E3F4E' },
    butter: { tint: '#F5EFD2', accent: '#E9DDA2', ink: '#6E6020' },
    mint: { tint: '#DFF0EA', accent: '#BFE0D4', ink: '#2C6A57' },
    peach: { tint: '#F8E6DA', accent: '#EFC9AE', ink: '#93532C' },
    stone: { tint: '#ECE7E0', accent: '#D9D2C7', ink: '#5A544C' },
  },
  dark: {
    coral: { tint: '#3A2A25', accent: '#5C4037', ink: '#E8B9A7' },
    lavender: { tint: '#2D2936', accent: '#474057', ink: '#CFC4E3' },
    sage: { tint: '#243028', accent: '#374A3D', ink: '#B9D3C0' },
    sand: { tint: '#352F22', accent: '#524833', ink: '#E2CFA6' },
    sky: { tint: '#22303A', accent: '#344A59', ink: '#B5D0E1' },
    rose: { tint: '#3A262B', accent: '#573A41', ink: '#E6BCC4' },
    butter: { tint: '#34311F', accent: '#504B2E', ink: '#E4D795' },
    mint: { tint: '#1F332D', accent: '#2F4E44', ink: '#AEDCCB' },
    peach: { tint: '#3B2C22', accent: '#5A4232', ink: '#EEC3A4' },
    stone: { tint: '#2E2A26', accent: '#46403A', ink: '#D2CBC1' },
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radii = { card: 24, row: 16, button: 14, chip: 999 } as const;

/** Horizontal padding of every screen. */
export const screenPadding = 20;

/**
 * Fraunces (a soft, characterful serif) for titles and numbers, with its italic
 * for highlights; DM Sans for everything else. One family name per weight,
 * because Android ignores fontWeight for custom fonts.
 */
export const fonts = {
  display: 'Fraunces_500Medium',
  displayItalic: 'Fraunces_600SemiBold_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansSemibold: 'DMSans_600SemiBold',
} as const;

export type TextVariant =
  | 'kicker'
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

export const typography: Record<TextVariant, { style: TextStyle; maxFontSizeMultiplier?: number }> = {
  /** Small capitals above titles and sections: 'FRIDAY', 'UPCOMING'. */
  kicker: {
    style: { fontFamily: fonts.sansSemibold, fontSize: 12, lineHeight: 16, letterSpacing: 1.6, textTransform: 'uppercase' },
    maxFontSizeMultiplier: 1.6,
  },
  /** Screen titles. */
  display: { style: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, letterSpacing: -0.6 }, maxFontSizeMultiplier: 1.4 },
  heading: { style: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 }, maxFontSizeMultiplier: 1.5 },
  /** The day count on an event's own screen. */
  counterHero: { style: { fontFamily: fonts.displayItalic, fontSize: 88, lineHeight: 96, letterSpacing: -1.5 }, maxFontSizeMultiplier: 1.1 },
  /** Day counts on featured cards. */
  counter: { style: { fontFamily: fonts.displayItalic, fontSize: 64, lineHeight: 72, letterSpacing: -1 }, maxFontSizeMultiplier: 1.2 },
  /** Day counts on cards. */
  counterMedium: { style: { fontFamily: fonts.displayItalic, fontSize: 40, lineHeight: 46, letterSpacing: -0.5 }, maxFontSizeMultiplier: 1.25 },
  /** Small day counts and stats. */
  counterSmall: { style: { fontFamily: fonts.displayItalic, fontSize: 28, lineHeight: 34 }, maxFontSizeMultiplier: 1.3 },
  title: { style: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22 } },
  body: { style: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 } },
  bodyStrong: { style: { fontFamily: fonts.sansSemibold, fontSize: 15, lineHeight: 22 } },
  label: { style: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 18 } },
  caption: { style: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 } },
};
