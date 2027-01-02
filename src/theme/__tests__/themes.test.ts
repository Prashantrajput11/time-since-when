import { THEME_KEYS } from '@/domain/models';

import { isProTheme, themeLook } from '../themes';
import { accents, colors, palette, type ColorScheme } from '../tokens';

/** WCAG contrast ratio of two '#RRGGBB' colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const SCHEMES: ColorScheme[] = ['light', 'dark'];
const PRO_THEMES = THEME_KEYS.filter(isProTheme);

describe('themes', () => {
  it('uses the plain colours and the picked accent in Classic', () => {
    expect(themeLook('classic', 'dark', 'sage')).toEqual({ colors: colors.dark, accent: accents.dark.sage, palette: palette.dark, stars: false });
  });

  it('gives each Pro theme its own highlight, whatever accent was picked', () => {
    for (const theme of PRO_THEMES) {
      for (const scheme of SCHEMES) {
        expect(themeLook(theme, scheme, 'sage').accent).toEqual(themeLook(theme, scheme, 'lavender').accent);
        expect(themeLook(theme, scheme, 'sage').colors.backdrop).toBeTruthy();
      }
    }
  });

  it('shows stars only in Night sky at night', () => {
    const starry = THEME_KEYS.flatMap((theme) => SCHEMES.filter((scheme) => themeLook(theme, scheme, 'terracotta').stars).map((scheme) => `${theme} ${scheme}`));
    expect(starry).toEqual(['nightSky dark']);
  });

  it.each(PRO_THEMES.flatMap((theme) => SCHEMES.map((scheme) => [theme, scheme] as const)))('keeps text readable in %s, %s', (theme, scheme) => {
    const { colors: c, accent } = themeLook(theme, scheme, 'terracotta');
    const fails: string[] = [];
    const check = (name: string, fg: string, bg: string) => {
      if (contrast(fg, bg) < 4.5) fails.push(`${name} ${contrast(fg, bg).toFixed(2)}`);
    };
    for (const [bgName, bg] of [
      ['background', c.background],
      ['surface', c.surface],
      ['surfaceMuted', c.surfaceMuted],
      ['accent tint', accent.tint],
    ] as const) {
      check(`text on ${bgName}`, c.text, bg);
      check(`secondary text on ${bgName}`, c.textSecondary, bg);
    }
    check('accent on background', accent.strong, c.background);
    check('accent on surface', accent.strong, c.surface);
    check('text on accent', accent.onStrong, accent.strong);
    check('text on danger', c.onDanger, c.danger);
    check('danger on surface', c.danger, c.surface);
    expect(fails).toEqual([]);
  });

  it.each(THEME_KEYS.flatMap((theme) => SCHEMES.map((scheme) => [theme, scheme] as const)))('keeps item colours readable in %s, %s', (theme, scheme) => {
    const { colors: c, palette: swatches } = themeLook(theme, scheme, 'terracotta');
    const fails: string[] = [];
    const check = (name: string, fg: string, bg: string, least: number) => {
      if (contrast(fg, bg) < least) fails.push(`${name} ${contrast(fg, bg).toFixed(2)}`);
    };
    for (const [key, swatch] of Object.entries(swatches)) {
      check(`${key}: text on its strip`, swatch.onStrip, swatch.strip, 4.5);
      check(`${key}: ink on its tint`, swatch.ink, swatch.tint, 4.5);
      check(`${key}: text on its tint`, c.text, swatch.tint, 4.5);
      check(`${key}: ink on surface`, swatch.ink, c.surface, 4.5);
      // The tick on a picked swatch is an icon, so 3:1.
      check(`${key}: tick on its swatch`, swatch.ink, swatch.accent, 3);
    }
    expect(fails).toEqual([]);
  });

  it("shades item colours for the dark Pro themes that aren't Classic's brown-black", () => {
    for (const theme of ['nightSky', 'terracotta'] as const) {
      const swatches = themeLook(theme, 'dark', 'terracotta').palette;
      for (const [key, swatch] of Object.entries(swatches)) {
        expect(swatch.tint).not.toBe(palette.dark[key as keyof typeof palette.dark].tint);
      }
    }
    // Night sky's pages are deep with light text, not Classic dark's pastels.
    const night = themeLook('nightSky', 'dark', 'terracotta').palette;
    expect(night.coral.strip).not.toBe(palette.dark.coral.strip);
    expect(night.coral.onStrip).toBe('#FFFDFA');
  });
});
