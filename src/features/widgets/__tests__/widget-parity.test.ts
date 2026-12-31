import { readFileSync } from 'node:fs';
import path from 'node:path';

import { hasPro, type AccessState } from '@/features/pro/access-policy';

import { widgetProgress } from '../widget-progress';
import type { WidgetAccess, WidgetItem } from '../widget-snapshot';
import { DEFAULT_NEW_STYLE, effectiveWidgetStyle, FREE_FALLBACK_STYLE, offeredWidgetStyles, WIDGET_STYLES } from '../widget-styles';

/*
 * The cases the widgets' Kotlin must agree with (WidgetParityTest.kt reads the
 * same file). When one side changes, change the fixture and both sides.
 */

interface Fixture {
  styles: { id: string; name: string; tier: string; usesBackground: boolean }[];
  fallback: string;
  defaultNew: string;
  effectiveStyle: { preferred: string | null; pro: boolean; expected: string }[];
  access: { name: string; access: WidgetAccess; now: number; expected: boolean }[];
  progress: { name: string; today: string; item: Partial<WidgetItem> & Pick<WidgetItem, 'kind'>; expected: number | null }[];
}

const fixture = JSON.parse(
  readFileSync(path.join(__dirname, '../../../../modules/days-widgets/android/src/test/resources/widget-parity.json'), 'utf8'),
) as Fixture;

/** The snapshot's verdict read back as the app's access state; the widgets do the same with it. */
function accessOf({ plan, checkedAt, expiresAt }: WidgetAccess): AccessState {
  if (plan === null) return { kind: 'free', checkedAt: 0 };
  if (plan === 'lifetime') return { kind: 'pro', plan, checkedAt: 0, expiresAt: null };
  return { kind: 'pro', plan, checkedAt: checkedAt ?? 0, expiresAt: expiresAt ?? 0 };
}

/** Fills in what an item leaves out the way the snapshot would write it. */
function item(partial: Fixture['progress'][number]['item']): WidgetItem {
  const base = { key: 'x', title: 'x', category: null, favourite: false, link: '', colours: null as never, photo: null };
  switch (partial.kind) {
    case 'countdown':
      return { ...base, dates: [], last: null, more: false, repeat: null, createdOn: null, ...partial } as WidgetItem;
    case 'since':
      return { ...base, start: '2020-01-01', ...partial } as WidgetItem;
    case 'activity':
      return { ...base, lastDone: null, due: null, ...partial } as WidgetItem;
  }
}

describe('the widget designs', () => {
  it('match the fixture, in the gallery’s order', () => {
    expect(WIDGET_STYLES.map(({ id, name, tier, usesBackground }) => ({ id, name, tier, usesBackground }))).toEqual(fixture.styles);
    expect(FREE_FALLBACK_STYLE).toBe(fixture.fallback);
    expect(DEFAULT_NEW_STYLE).toBe(fixture.defaultNew);
  });

  it.each(fixture.effectiveStyle)('$preferred with Pro $pro shows as $expected', ({ preferred, pro, expected }) => {
    expect(effectiveWidgetStyle(preferred, pro)).toBe(expected);
  });

  it('offers the Pro designs only once Pro is on sale', () => {
    expect(offeredWidgetStyles(false).map((style) => style.id)).toEqual(['legacy', 'calendar_classic', 'minimal']);
    expect(offeredWidgetStyles(true)).toHaveLength(9);
  });
});

describe('Pro, as the widgets judge it', () => {
  it.each(fixture.access)('$name', ({ access, now, expected }) => {
    expect(hasPro(accessOf(access), now)).toBe(expected);
  });
});

describe('widgetProgress', () => {
  it.each(fixture.progress)('$name', ({ today, item: partial, expected }) => {
    const progress = widgetProgress(item(partial), today);
    if (expected === null) expect(progress).toBeNull();
    else expect(progress).toBeCloseTo(expected, 12);
  });
});
