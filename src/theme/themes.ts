import type { AccentKey, PaletteKey, ThemeKey } from '@/domain/models';

import { accents, colors, palette, photoColors, type AccentTokens, type ColorScheme, type ColorTokens, type PaletteSwatch } from './tokens';

/** Everything a theme decides, for one of light or dark. */
export interface ThemeLook {
  colors: ColorTokens;
  /** Pro themes bring their own highlight; Classic uses the accent the user picked. */
  accent: AccentTokens;
  /** The item colours, shaded to sit in the theme: coral stays coral, but its strip and tints suit the background. */
  palette: Record<PaletteKey, PaletteSwatch>;
  /** Night sky at night: stars behind every screen. */
  stars: boolean;
}

type ProThemeKey = Exclude<ThemeKey, 'classic'>;

export const THEME_NAMES: Record<ThemeKey, string> = {
  classic: 'Classic',
  ember: 'Ember',
  terracotta: 'Terracotta',
  nightSky: 'Night sky',
};

export const isProTheme = (key: ThemeKey): key is ProThemeKey => key !== 'classic';

/*
 * Text colours are 4.5:1 or better on `background`, on the brightest part of
 * `backdrop`, and on `surface`, `surfaceMuted` and the accent's `tint`; so is
 * `accent.strong`, as in the Classic colours.
 */

/** `b` mixed into `a`: 0 gives `a`, 1 gives `b`. Both '#RRGGBB'. */
/** `a` moved `amount` (0 to 1) of the way to `b`, for hex colours. */
export function mixColours(a: string, b: string, amount: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return (
    '#' +
    [1, 3, 5]
      .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * amount))
      .map((c) => c.toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

/**
 * Item colours for a theme's own surface. Tints (icon badges, chips) and the
 * picker's swatches are the strip mixed into `surface`, so they belong to the
 * theme instead of Classic's brown-black; icons keep Classic's ink for the scheme.
 */
function paletteOn(
  surface: string,
  strips: Record<PaletteKey, Pick<PaletteSwatch, 'strip' | 'onStrip'>>,
  ink: Record<PaletteKey, PaletteSwatch>,
): Record<PaletteKey, PaletteSwatch> {
  const keys = Object.keys(strips) as PaletteKey[];
  return Object.fromEntries(
    keys.map((key) => {
      const { strip, onStrip } = strips[key];
      return [key, { tint: mixColours(surface, strip, 0.2), accent: mixColours(surface, strip, 0.42), ink: ink[key].ink, strip, onStrip }];
    }),
  ) as Record<PaletteKey, PaletteSwatch>;
}

/** The same strips with a different colour for their text. */
function withStripText(
  swatches: Record<PaletteKey, PaletteSwatch>,
  text: (swatch: PaletteSwatch) => string,
): Record<PaletteKey, Pick<PaletteSwatch, 'strip' | 'onStrip'>> {
  const keys = Object.keys(swatches) as PaletteKey[];
  return Object.fromEntries(keys.map((key) => [key, { strip: swatches[key].strip, onStrip: text(swatches[key]) }])) as Record<
    PaletteKey,
    Pick<PaletteSwatch, 'strip' | 'onStrip'>
  >;
}

/** From the paywall: espresso with a warm terracotta glow, or cream with a peach one. */
const ember: Record<ColorScheme, ThemeLook> = {
  light: {
    colors: {
      background: '#F6EEE6',
      backdrop:
        'radial-gradient(ellipse 150% 60% at 50% 0%, rgba(236, 150, 110, 0.38) 0%, rgba(236, 150, 110, 0.13) 55%, rgba(236, 150, 110, 0) 100%)',
      surface: '#FFFCF8',
      surfaceMuted: '#F0E4DA',
      border: '#E6D7CA',
      text: '#201915',
      textSecondary: '#665950',
      textTertiary: '#A4968B',
      inverse: '#201915',
      onInverse: '#FFFCF8',
      danger: '#B3261E',
      onDanger: '#FFFCF8',
      ripple: 'rgba(32, 25, 21, 0.08)',
      cardShadow: '0px 1px 1px rgba(0, 0, 0, 0.04), 0px 14px 26px -16px rgba(120, 60, 30, 0.35)',
      ...photoColors,
    },
    accent: { strong: '#973F24', soft: '#E8A285', tint: '#F8DFD2', onStrong: '#FFFFFF' },
    palette: palette.light,
    stars: false,
  },
  dark: {
    colors: {
      background: '#15110E',
      backdrop:
        'radial-gradient(ellipse 150% 70% at 50% 0%, rgba(236, 159, 127, 0.3) 0%, rgba(236, 159, 127, 0.11) 55%, rgba(236, 159, 127, 0) 100%)',
      surface: '#221A16',
      surfaceMuted: '#2F2520',
      border: '#3D312A',
      text: '#F6EEE4',
      textSecondary: '#B9AC9F',
      textTertiary: '#85786D',
      inverse: '#F6EEE4',
      onInverse: '#15110E',
      danger: '#F2B8B5',
      onDanger: '#15110E',
      ripple: 'rgba(246, 238, 228, 0.10)',
      cardShadow: '0px 14px 28px -18px rgba(0, 0, 0, 0.8)',
      ...photoColors,
    },
    accent: { strong: '#EC9F7F', soft: '#A35E45', tint: '#3E2920', onStrong: '#1F120C' },
    // Classic's dark colours are already this espresso.
    palette: palette.dark,
    stars: false,
  },
};

/** From the tear-off paywall: sand under a morning sun, or deep rust with butter yellow. */
const terracotta: Record<ColorScheme, ThemeLook> = {
  light: {
    colors: {
      background: '#F4E6D8',
      backdrop:
        'radial-gradient(ellipse 130% 45% at 50% 0%, rgba(255, 206, 120, 0.38) 0%, rgba(255, 206, 120, 0) 100%), linear-gradient(180deg, #EFCDB2 0%, #F2DAC6 35%, rgba(244, 230, 216, 0) 75%)',
      surface: '#FFFAF4',
      surfaceMuted: '#F1DFCF',
      border: '#E8D2BF',
      text: '#2A150D',
      textSecondary: '#6E4E3E',
      textTertiary: '#AD8F7E',
      inverse: '#2A150D',
      onInverse: '#FFFAF4',
      danger: '#A8231B',
      onDanger: '#FFFAF4',
      ripple: 'rgba(42, 21, 13, 0.08)',
      cardShadow: '0px 1px 1px rgba(0, 0, 0, 0.04), 0px 14px 26px -16px rgba(146, 63, 39, 0.38)',
      ...photoColors,
    },
    accent: { strong: '#923F27', soft: '#E0A184', tint: '#F6D9C6', onStrong: '#FFFFFF' },
    palette: palette.light,
    stars: false,
  },
  dark: {
    colors: {
      background: '#38150B',
      backdrop:
        'radial-gradient(ellipse 140% 50% at 50% 0%, rgba(255, 190, 140, 0.16) 0%, rgba(255, 190, 140, 0) 100%), linear-gradient(180deg, #7A3420 0%, #5C2616 35%, rgba(56, 21, 11, 0) 80%)',
      surface: '#4A1D10',
      surfaceMuted: '#5E2A1A',
      border: '#6E3826',
      text: '#FFF3EA',
      textSecondary: '#F0CDBA',
      textTertiary: '#B88C78',
      inverse: '#FFF3EA',
      onInverse: '#38150B',
      danger: '#FFB4AB',
      onDanger: '#38150B',
      ripple: 'rgba(255, 243, 234, 0.10)',
      cardShadow: '0px 14px 28px -18px rgba(20, 4, 0, 0.85)',
      ...photoColors,
    },
    accent: { strong: '#F2C230', soft: '#A8801C', tint: '#6A4314', onStrong: '#2A130B' },
    // Light strips with rust-dark text, like the butter highlight; deep ones would sink into the rust.
    palette: paletteOn('#4A1D10', withStripText(palette.dark, () => '#2A130B'), palette.dark),
    stars: false,
  },
};

/** From the night-sky paywall: navy, stars and gold, or the sky at dawn with navy ink. */
const nightSky: Record<ColorScheme, ThemeLook> = {
  light: {
    colors: {
      background: '#F3EEEA',
      backdrop: 'linear-gradient(180deg, #D5DDF4 0%, #E3E2F1 25%, #F1E5DE 50%, rgba(243, 238, 234, 0) 80%)',
      surface: '#FFFEFC',
      surfaceMuted: '#E9E8F0',
      border: '#DDDCE8',
      text: '#141A33',
      textSecondary: '#535A78',
      textTertiary: '#9599B0',
      inverse: '#141A33',
      onInverse: '#FFFEFC',
      danger: '#B3261E',
      onDanger: '#FFFEFC',
      ripple: 'rgba(20, 26, 51, 0.08)',
      cardShadow: '0px 1px 1px rgba(0, 0, 0, 0.04), 0px 14px 26px -16px rgba(30, 40, 90, 0.30)',
      ...photoColors,
    },
    accent: { strong: '#2D3B85', soft: '#A7B1E0', tint: '#E0E4F6', onStrong: '#FFFFFF' },
    palette: palette.light,
    stars: false,
  },
  dark: {
    colors: {
      background: '#0A0E22',
      backdrop:
        'radial-gradient(ellipse 140% 50% at 50% 0%, rgba(120, 140, 230, 0.26) 0%, rgba(120, 140, 230, 0) 100%), linear-gradient(180deg, #18204A 0%, rgba(10, 14, 34, 0) 65%)',
      surface: '#141A38',
      surfaceMuted: '#1F2750',
      border: '#2A335E',
      text: '#EEF1FB',
      textSecondary: '#A9B1D1',
      textTertiary: '#6C759B',
      inverse: '#EEF1FB',
      onInverse: '#0A0E22',
      danger: '#F2B8B5',
      onDanger: '#0A0E22',
      ripple: 'rgba(238, 241, 251, 0.10)',
      cardShadow: '0px 14px 28px -18px rgba(0, 0, 0, 0.85)',
      ...photoColors,
    },
    accent: { strong: '#E9C46A', soft: '#8C7438', tint: '#3B3524', onStrong: '#1B1608' },
    // The deep page colours of light, as on the widgets, so pages glow against the navy
    // instead of Classic dark's pastels; stone turns slate to sit in the night.
    palette: paletteOn(
      '#141A38',
      { ...withStripText(palette.light, (swatch) => (swatch.onStrip === palette.light.butter.onStrip ? '#0A0E22' : '#FFFDFA')), stone: { strip: '#5F6378', onStrip: '#FFFDFA' } },
      palette.dark,
    ),
    stars: true,
  },
};

const PRO_THEMES: Record<ProThemeKey, Record<ColorScheme, ThemeLook>> = { ember, terracotta, nightSky };

/** The colours a theme shows in light or dark. */
export function themeLook(key: ThemeKey, scheme: ColorScheme, accentKey: AccentKey): ThemeLook {
  if (isProTheme(key)) return PRO_THEMES[key][scheme];
  return { colors: colors[scheme], accent: accents[scheme][accentKey], palette: palette[scheme], stars: false };
}
