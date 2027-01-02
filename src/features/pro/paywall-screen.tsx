import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentType } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type TextStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { haptics } from '@/lib/haptics';
import { openPage, PLAY_TERMS_URL, PRIVACY_POLICY_URL } from '@/lib/links';
import { loadPlans, proManagementUrl, proPreview, purchasePlan, purchasesSupported, restorePro } from '@/services/purchases';
import { fonts, proColors, useTheme } from '@/theme';

import type { PaywallDay } from './paywall-day';
import { buildPlanRows, COMPARISON, comparisonLabel, defaultPlanId, SAMPLE_PLANS, type ComparisonRow, type PlanRow } from './pro-plans';
import { usePro } from './pro-state';
import { usePaywallDay } from './use-paywall-day';
import { BuntingArt, FlipArt, NightArt, PolaroidArt, StripesArt } from './widget-art';

/** A build without a RevenueCat key (development, or a test APK) shows sample prices, to check the design. It sells nothing. */
const SAMPLE = proPreview;

type PlansState = { status: 'loading' } | { status: 'ready'; rows: PlanRow[] } | { status: 'error' } | { status: 'unavailable' };

const initialPlans = (): PlansState =>
  SAMPLE ? { status: 'ready', rows: buildPlanRows(SAMPLE_PLANS) } : purchasesSupported ? { status: 'loading' } : { status: 'unavailable' };

/** Test builds: nothing to buy, but Pro can be tried until the app closes. */
const sampleAlert = (tryPro: (() => void) | undefined) =>
  Alert.alert(
    'Sample prices',
    'This test build has no RevenueCat key, so it can’t sell Pro. Add EXPO_PUBLIC_REVENUECAT_ANDROID_KEY to .env.local.',
    tryPro ? [{ text: 'Close', style: 'cancel' }, { text: 'Try Pro for now', onPress: tryPro }] : undefined,
  );

/** The widest the paywall's column grows on big screens. */
const MAX_WIDTH = 440;
/** The hero is drawn for a 358-point column and scaled down on narrower ones. */
const HERO_WIDTH = 358;
const HERO_HEIGHT = 170;

/**
 * Days Tracker Pro (docs/DECISIONS.md): the user's own day in five Pro designs,
 * what Pro adds, the three plans and one button. Opened from Settings, after the
 * first save, and (later) from a Pro widget design.
 */
export function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { item } = useLocalSearchParams<{ item?: string; from?: string }>();
  const { isPro, unlockPreview } = usePro();
  // A Pro theme being tried in Settings is saved once Pro is unlocked.
  const { keepTrial } = useTheme();
  const day = usePaywallDay(item);

  const [plans, setPlans] = useState<PlansState>(initialPlans);
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    if (SAMPLE || !purchasesSupported) return;
    let live = true;
    loadPlans()
      .then((storePlans) => {
        if (!live) return;
        const rows = buildPlanRows(storePlans);
        setPlans(rows.length > 0 ? { status: 'ready', rows } : { status: 'error' });
      })
      .catch(() => {
        if (live) setPlans({ status: 'error' });
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const rows = plans.status === 'ready' ? plans.rows : [];
  const selectedId = chosen ?? defaultPlanId(rows);
  const selected = rows.find((row) => row.id === selectedId);
  const owned = isPro || unlocked;
  const column = Math.min(windowWidth, MAX_WIDTH) - 32;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const retry = () => {
    setPlans({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const tryPro = unlockPreview
    ? () => {
        unlockPreview();
        haptics.success();
        keepTrial();
        setUnlocked(true);
      }
    : undefined;

  const unlock = async () => {
    if (!selected || busy) return;
    if (SAMPLE) return sampleAlert(tryPro);
    setBusy('buy');
    const outcome = await purchasePlan(selected.id);
    setBusy(null);
    if (outcome.status === 'pro') {
      haptics.success();
      keepTrial();
      setUnlocked(true);
    } else if (outcome.status === 'pending') {
      Alert.alert('Payment pending', 'Google Play will unlock Pro as soon as your payment goes through. You can close this.');
    } else if (outcome.status === 'failed') {
      Alert.alert('Couldn’t unlock Pro', outcome.message);
    }
  };

  const restore = async () => {
    if (busy) return;
    if (SAMPLE) return sampleAlert(tryPro);
    setBusy('restore');
    try {
      if (await restorePro()) {
        haptics.success();
        keepTrial();
        setUnlocked(true);
      } else {
        Alert.alert(
          'No Pro purchase found',
          'This Google account hasn’t bought Pro. If you bought it with another account, switch to it in the Play Store and try again.',
        );
      }
    } catch {
      Alert.alert('Couldn’t restore', 'Check your connection and try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={styles.glow} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.column, { width: column }]}>
          <View style={styles.topBar}>
            {owned ? (
              <View />
            ) : (
              <Pressable accessibilityRole="button" onPress={restore} disabled={busy !== null} hitSlop={8} style={styles.restore}>
                {busy === 'restore' ? (
                  <ActivityIndicator color={proColors.secondary} />
                ) : (
                  <Text style={styles.restoreLabel} maxFontSizeMultiplier={1.4}>
                    Restore
                  </Text>
                )}
              </Pressable>
            )}
            <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={close} scaleTo={0.92} style={styles.close}>
              <Icon name="close" color={proColors.text} size={20} />
            </PressableScale>
          </View>

          <Hero day={day} width={column} />

          {owned ? (
            <Owned onDone={close} />
          ) : (
            <>
              <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.headline}>
                For the days you{'\n'}
                <Text style={styles.headlineEm}>can’t wait</Text> for
              </Text>

              <Comparison />

              <View accessibilityRole="radiogroup" accessibilityLabel="Plans" style={styles.plans}>
                {plans.status === 'ready' ? (
                  rows.map((row) => (
                    <PlanOption
                      key={row.id}
                      row={row}
                      checked={row.id === selectedId}
                      onPress={() => {
                        if (row.id !== selectedId) haptics.tap();
                        setChosen(row.id);
                      }}
                    />
                  ))
                ) : (
                  <PlansMessage state={plans} onRetry={retry} />
                )}
              </View>

              <UnlockButton disabled={!selected || busy !== null} busy={busy === 'buy'} onPress={unlock} />
              <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.4} style={styles.terms}>
                {selected?.terms ?? ''}
                {SAMPLE ? '\nSample prices: this build can’t sell Pro.' : ''}
              </Text>

              <View style={styles.footer}>
                <Pressable accessibilityRole="link" onPress={() => openPage(PRIVACY_POLICY_URL)} style={styles.footerLink}>
                  <Text style={styles.footerLinkLabel} maxFontSizeMultiplier={1.4}>
                    Privacy
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={close} style={styles.notNow}>
                  <Text style={styles.notNowLabel} maxFontSizeMultiplier={1.4}>
                    Not now
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="link" onPress={() => openPage(PLAY_TERMS_URL)} style={[styles.footerLink, styles.footerLinkEnd]}>
                  <Text style={styles.footerLinkLabel} maxFontSizeMultiplier={1.4}>
                    Terms
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

interface HeroCard {
  key: string;
  Art: ComponentType<{ day: PaywallDay; size: number }>;
  size: number;
  /** Centre, from the middle of the column and the top of the hero. */
  dx: number;
  cy: number;
  rotate: number;
  /** Pushed back: a little darker. */
  back?: boolean;
}

const HERO_CARDS: readonly HeroCard[] = [
  { key: 'night', Art: NightArt, size: 96, dx: -126, cy: 66, rotate: -14, back: true },
  { key: 'bunting', Art: BuntingArt, size: 96, dx: 126, cy: 66, rotate: 14, back: true },
  { key: 'polaroid', Art: PolaroidArt, size: 116, dx: -84, cy: 98, rotate: -7 },
  { key: 'stripes', Art: StripesArt, size: 116, dx: 84, cy: 98, rotate: 7 },
  { key: 'flip', Art: FlipArt, size: 144, dx: 0, cy: 92, rotate: 0 },
];

/** Five Pro designs fanned like cards, each showing the user's day. */
function Hero({ day, width }: { day: PaywallDay; width: number }) {
  const f = Math.min(1, width / HERO_WIDTH);
  const label = day.own
    ? `${day.title} in five Pro widget designs: Night sky, Bunting, Polaroid, Stripes and Flip clock`
    : 'Five Pro widget designs fanned out: Night sky, Bunting, Polaroid, Stripes and Flip clock';
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height: HERO_HEIGHT * f }}>
      {HERO_CARDS.map(({ key, Art, size, dx, cy, rotate, back }, index) => {
        const side = size * f;
        return (
          <Animated.View
            key={key}
            entering={FadeInDown.delay(70 * index).duration(460).easing(Easing.out(Easing.cubic))}
            style={{
              position: 'absolute',
              left: width / 2 + dx * f - side / 2,
              top: cy * f - side / 2,
              width: side,
              height: side,
              borderRadius: (24 * side) / 176,
              boxShadow: back ? '0px 18px 30px -12px rgba(0, 0, 0, 0.75)' : '0px 26px 44px -14px rgba(0, 0, 0, 0.85)',
              transform: [{ rotate: `${rotate}deg` }],
            }}
          >
            <Art day={day} size={side} />
            {back ? <View style={[StyleSheet.absoluteFill, styles.dim, { borderRadius: (24 * side) / 176 }]} /> : null}
          </Animated.View>
        );
      })}
      <Animated.View
        entering={FadeInDown.delay(420).duration(420)}
        style={[styles.seal, { left: width / 2 + 47 * f, top: 21 * f, width: 46 * f, height: 46 * f, borderRadius: 23 * f }]}
      >
        <Text allowFontScaling={false} style={[styles.sealLabel, { fontSize: 11 * f }]}>
          PRO
        </Text>
      </Animated.View>
    </View>
  );
}

function Comparison() {
  return (
    <View style={styles.table}>
      <View style={styles.tableRow} accessible={false} importantForAccessibility="no-hide-descendants">
        <Text style={[styles.tableHead, styles.labelCell]} maxFontSizeMultiplier={1.3}>
          WHAT YOU GET
        </Text>
        <Text style={[styles.tableHead, styles.valueCell, styles.centerText]} maxFontSizeMultiplier={1.3}>
          FREE
        </Text>
        <Text style={[styles.tableHead, styles.valueCell, styles.centerText, styles.proCell, { color: proColors.accent }]} maxFontSizeMultiplier={1.3}>
          PRO
        </Text>
      </View>
      {COMPARISON.map((row) => (
        <View key={row.label} accessible accessibilityLabel={comparisonLabel(row)} style={[styles.tableRow, styles.tableBodyRow]}>
          <Text style={[styles.tableLabel, styles.labelCell]} maxFontSizeMultiplier={1.3}>
            {row.label}
          </Text>
          <Cell value={row.free} />
          <Cell value={row.pro} pro />
        </View>
      ))}
    </View>
  );
}

function Cell({ value, pro }: { value: ComparisonRow['free']; pro?: boolean }) {
  const colour = pro ? proColors.accent : proColors.secondary;
  return (
    <View style={[styles.valueCell, pro && styles.proCell]}>
      {value === true ? (
        <Icon name="check" color={colour} size={18} />
      ) : (
        <Text style={[styles.tableValue, { color: colour }, pro && styles.tableValuePro]} maxFontSizeMultiplier={1.3}>
          {value === false ? '—' : value}
        </Text>
      )}
    </View>
  );
}

function PlanOption({ row, checked, onPress }: { row: PlanRow; checked: boolean; onPress: () => void }) {
  const label = `${row.name}, ${row.price} ${row.unit === 'once' ? 'once' : row.unit.replace('/', 'a ')}, ${row.sub}${row.badge ? `, ${row.badge.toLowerCase()}` : ''}`;
  return (
    <View>
      <PressableScale
        accessibilityRole="radio"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        onPress={onPress}
        style={[
          styles.planRing,
          checked ? { padding: 1.5, backgroundImage: proColors.ringSelected, boxShadow: '0px 8px 24px rgba(236, 159, 127, 0.16)' } : { padding: 1, backgroundColor: proColors.border },
        ]}
      >
        <View style={[styles.plan, { backgroundColor: checked ? proColors.rowSelected : proColors.row, minHeight: checked ? 51 : 52 }]}>
          <View style={[styles.radio, { borderColor: checked ? proColors.accent : 'rgba(255, 235, 220, 0.3)', backgroundColor: checked ? proColors.accent : 'transparent' }]}>
            {checked ? <View style={styles.radioDot} /> : null}
          </View>
          <View style={styles.planText}>
            <Text style={styles.planName} maxFontSizeMultiplier={1.3}>
              {row.name}
            </Text>
            <Text style={styles.planSub} maxFontSizeMultiplier={1.3}>
              {row.sub}
            </Text>
          </View>
          <Text style={styles.planPrice} maxFontSizeMultiplier={1.3}>
            {row.price}
            <Text style={styles.planUnit}> {row.unit}</Text>
          </Text>
        </View>
      </PressableScale>
      {row.badge ? (
        <View pointerEvents="none" style={styles.badge}>
          <Text allowFontScaling={false} style={styles.badgeLabel}>
            {row.badge}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function PlansMessage({ state, onRetry }: { state: PlansState; onRetry: () => void }) {
  if (state.status === 'loading') {
    return (
      <View style={styles.plansMessage}>
        <ActivityIndicator color={proColors.accent} />
        <Text style={styles.plansMessageText}>Getting prices from Google Play…</Text>
      </View>
    );
  }
  const unavailable = state.status === 'unavailable';
  return (
    <View style={styles.plansMessage}>
      <Text style={styles.plansMessageText}>
        {unavailable ? 'Pro isn’t available on this phone yet.' : 'Couldn’t get prices from Google Play. Check your connection.'}
      </Text>
      {unavailable ? null : (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

/** The one big button, with a single glint across it once it appears (skipped when the phone asks for less motion). */
function UnlockButton({ label = 'Unlock Pro', disabled, busy, onPress }: { label?: string; disabled: boolean; busy: boolean; onPress: () => void }) {
  const reduceMotion = useReducedMotion();
  const width = useSharedValue(0);
  const progress = useSharedValue(0);
  const sheen = useAnimatedStyle(() => ({
    width: width.get() * 0.4,
    transform: [{ translateX: -width.get() * 0.4 + progress.get() * width.get() * 1.6 }, { skewX: '-18deg' }],
  }));

  useEffect(() => {
    if (reduceMotion) return;
    progress.set(withDelay(800, withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) })));
  }, [reduceMotion, progress]);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      onLayout={(event) => width.set(event.nativeEvent.layout.width)}
      style={[styles.cta, { opacity: disabled && !busy ? 0.6 : 1 }]}
    >
      {busy ? (
        <ActivityIndicator color={proColors.onAccent} />
      ) : (
        <Text style={styles.ctaLabel} maxFontSizeMultiplier={1.3}>
          {label}
        </Text>
      )}
      {reduceMotion ? null : <Animated.View pointerEvents="none" style={[styles.sheen, sheen]} />}
    </PressableScale>
  );
}

/** After buying or restoring, or when opened by an owner. */
function Owned({ onDone }: { onDone: () => void }) {
  const manage = proManagementUrl();
  return (
    <>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={styles.headline}>
        Every design is <Text style={styles.headlineEm}>yours</Text>
      </Text>
      <Text style={styles.ownedBody} maxFontSizeMultiplier={1.4}>
        Thank you for supporting Days Tracker. Pick any design when you add a widget to your home screen.
      </Text>
      <UnlockButton label="Done" disabled={false} busy={false} onPress={onDone} />
      {manage ? (
        <Pressable accessibilityRole="link" onPress={() => openPage(manage)} style={styles.notNow}>
          <Text style={styles.notNowLabel} maxFontSizeMultiplier={1.4}>
            Manage subscription
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

const sans = (fontFamily: string, fontSize: number, lineHeight: number, color: string): TextStyle => ({ fontFamily, fontSize, lineHeight, color });

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: proColors.background,
  },
  glow: {
    position: 'absolute',
    left: -90,
    top: -60,
    width: 570,
    height: 470,
    backgroundImage: proColors.glow,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
  },
  column: {
    flexGrow: 1,
  },
  topBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  restore: {
    minHeight: 44,
    minWidth: 64,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  restoreLabel: sans(fonts.sansMedium, 14, 20, '#BDB2A6'),
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 235, 220, 0.14)',
    backgroundColor: proColors.closeFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: {
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  seal: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: 'linear-gradient(150deg, #F6C3AA, #E0835E)',
    boxShadow: '0px 8px 18px -6px rgba(0, 0, 0, 0.7)',
    transform: [{ rotate: '12deg' }],
  },
  sealLabel: {
    fontFamily: fonts.sansSemibold,
    letterSpacing: 0.9,
    color: proColors.onAccent,
  },
  headline: {
    marginTop: 10,
    fontFamily: fonts.serif,
    fontSize: 38,
    lineHeight: 41,
    letterSpacing: -0.4,
    color: proColors.text,
  },
  headlineEm: {
    fontFamily: fonts.serifItalic,
    color: proColors.accent,
  },
  table: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: proColors.border,
    backgroundColor: proColors.table,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tableBodyRow: {
    borderTopWidth: 1,
    borderTopColor: proColors.divider,
  },
  labelCell: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  valueCell: {
    width: '22%',
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  proCell: {
    backgroundColor: proColors.proColumn,
  },
  tableHead: {
    fontFamily: fonts.sansSemibold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.3,
    color: proColors.secondary,
  },
  tableLabel: sans(fonts.sansMedium, 14, 18, '#DDD3C7'),
  tableValue: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 18,
  },
  tableValuePro: {
    fontFamily: fonts.sansSemibold,
  },
  plans: {
    marginTop: 12,
    gap: 8,
  },
  planRing: {
    borderRadius: 16,
  },
  plan: {
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: proColors.onAccent,
  },
  planText: {
    flex: 1,
    gap: 1,
  },
  planName: sans(fonts.sansSemibold, 15, 20, proColors.text),
  planSub: sans(fonts.sans, 12.5, 17, proColors.secondary),
  planPrice: {
    fontFamily: fonts.sansSemibold,
    fontSize: 17,
    lineHeight: 22,
    color: proColors.text,
    fontVariant: ['tabular-nums'],
  },
  planUnit: {
    fontFamily: fonts.sans,
    fontSize: 12.5,
    color: proColors.secondary,
  },
  badge: {
    position: 'absolute',
    top: -9,
    right: 16,
    height: 18,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: proColors.accent,
    justifyContent: 'center',
  },
  badgeLabel: {
    fontFamily: fonts.sansSemibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
    color: proColors.onAccent,
  },
  plansMessage: {
    minHeight: 178,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: proColors.border,
    backgroundColor: proColors.row,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
  },
  plansMessageText: {
    ...sans(fonts.sans, 14, 20, proColors.body),
    textAlign: 'center',
  },
  retry: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: proColors.border,
  },
  retryLabel: sans(fonts.sansSemibold, 14, 20, proColors.text),
  cta: {
    marginTop: 14,
    minHeight: 56,
    borderRadius: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: proColors.button,
    boxShadow: proColors.buttonShadow,
  },
  ctaLabel: {
    fontFamily: fonts.sansSemibold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: 0.2,
    color: proColors.onAccent,
  },
  sheen: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundImage: proColors.sheen,
  },
  terms: {
    ...sans(fonts.sans, 12.5, 18, proColors.secondary),
    marginTop: 8,
    marginHorizontal: 12,
    minHeight: 36,
    textAlign: 'center',
  },
  footer: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerLink: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  footerLinkEnd: {
    alignItems: 'flex-end',
  },
  footerLinkLabel: sans(fonts.sans, 12, 16, proColors.secondary),
  notNow: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  notNowLabel: sans(fonts.sansMedium, 15, 20, proColors.body),
  ownedBody: {
    ...sans(fonts.sans, 15, 22, proColors.body),
    marginTop: 10,
  },
});
