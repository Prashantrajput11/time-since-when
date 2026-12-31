import { useLocalSearchParams, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Em } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CelebrationBurst } from '@/components/celebration-burst';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import { IconButton } from '@/components/icon-button';
import { PillButton } from '@/components/pill-button';
import { PressableScale } from '@/components/pressable-scale';
import { ScaledPreview } from '@/features/widgets/scaled-preview';
import { widgetStyle, type WidgetStyleId } from '@/features/widgets/widget-styles';
import { haptics } from '@/lib/haptics';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/links';
import { buy, getPlans, manageSubscriptions, purchasesSupported, restore, type Plan } from '@/services/purchases';
import { useWidgetKeys, WidgetPreview } from '@/services/widgets';
import { fonts, radii, screenPadding, spacing, useTheme, type ColorScheme } from '@/theme';

import { PAYWALL_PREVIEW } from './config';
import {
  benefits,
  HERO_START,
  headline,
  heroKey,
  nextHero,
  orderPlans,
  outcomeCopy,
  outcomeOf,
  paywallSource,
  planCopy,
  PREVIEW_PLANS,
  proStatus,
  type Outcome,
} from './paywall';
import { usePro } from './pro-provider';

type Plans = { status: 'loading' } | { status: 'ready'; plans: Plan[] } | { status: 'failed' };

/** A test build without billing shows sample plans (config.ts); a real build never does. */
const PREVIEW = PAYWALL_PREVIEW && !purchasesSupported;

/**
 * Days Tracker Pro (docs/PRD-2.0.md §9.3). Laid out like the paywalls that sell
 * best in widget apps: the product itself first (a home screen with the Pro designs,
 * drawn by the widgets with the user's own days), a short list of what Pro adds,
 * two plain plan cards, and the button always in reach at the bottom. Closing and
 * "Continue free" work from the first frame; prices are only the store's own;
 * nothing unlocks until the store's answer says Pro.
 */
export function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, accent } = useTheme();
  const reduceMotion = useReducedMotion();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const source = paywallSource(from);
  const { access, pro, legacyUnlimited, applyCustomerInfo, refresh } = usePro();
  const [attempt, setAttempt] = useState(0);
  const [plans, setPlans] = useState<Plans>(
    purchasesSupported ? { status: 'loading' } : { status: 'ready', plans: PREVIEW ? orderPlans(PREVIEW_PLANS) : [] },
  );
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | 'check' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [panelHeight, setPanelHeight] = useState(0);

  useEffect(() => {
    if (!purchasesSupported) return;
    let live = true;
    getPlans()
      .then((found) => live && setPlans({ status: 'ready', plans: orderPlans(found) }))
      .catch(() => live && setPlans({ status: 'failed' }));
    return () => {
      live = false;
    };
  }, [attempt]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const available = plans.status === 'ready' ? plans.plans : [];
  const chosen = available.find((plan) => plan.id === chosenId) ?? available[0] ?? null;
  const unlocked = outcome?.kind === 'unlocked';
  const selling = !pro && !unlocked && (purchasesSupported || PREVIEW);
  const words = headline(source);
  const terms = TERMS_URL;
  const enter = (step: number) => (reduceMotion ? undefined : FadeInDown.delay(90 * step).duration(420));

  const settle = (next: Outcome | null) => {
    setOutcome(next);
    if (next?.kind === 'unlocked') haptics.success();
  };

  const purchase = async () => {
    if (!chosen || busy) return;
    if (PREVIEW) {
      Alert.alert('This is a test build', 'The prices here are samples and nothing can be bought. The version from Google Play takes real payments.');
      return;
    }
    setBusy('buy');
    setOutcome(null);
    const result = await buy(chosen.id);
    const proNow = result.kind === 'done' ? applyCustomerInfo(result.info) : false;
    setBusy(null);
    settle(outcomeOf(result, proNow, 'buy'));
  };

  const restorePurchases = async () => {
    if (busy) return;
    setBusy('restore');
    setOutcome(null);
    const result = await restore();
    const proNow = result.kind === 'done' ? applyCustomerInfo(result.info) : false;
    setBusy(null);
    settle(outcomeOf(result, proNow, 'restore'));
  };

  const checkAgain = async () => {
    if (busy) return;
    setBusy('check');
    const proNow = await refresh();
    setBusy(null);
    settle(proNow ? { kind: 'unlocked' } : { kind: 'checking' });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: insets.top + spacing.sm, paddingBottom: panelHeight + spacing.xl }}
      >
        <View style={styles.bar}>
          <IconButton icon="close" label="Close" onPress={close} background={colors.surfaceMuted} size={40} />
          {purchasesSupported && !pro && !unlocked ? <PillButton label="Restore" onPress={() => void restorePurchases()} /> : null}
        </View>

        {WidgetPreview ? <Hero width={width} celebrate={unlocked} /> : null}

        <Animated.View entering={enter(1)} style={styles.header}>
          <View style={[styles.kicker, { backgroundColor: accent.tint }]}>
            <Icon name="workspace_premium" color={accent.strong} size={16} />
            <AppText variant="stripLabel" style={{ color: accent.strong }}>
              Days Tracker Pro
            </AppText>
          </View>
          <AppText variant="display" accessibilityRole="header" style={[styles.title, styles.centered]}>
            {pro || unlocked ? (
              <>
                You have <Em>Pro</Em>
              </>
            ) : (
              <>
                {words.lead} <Em>{words.em}</Em>
              </>
            )}
          </AppText>
          <AppText tone="secondary" style={styles.centered}>
            {pro ? proStatus(access, pro) : unlocked ? 'Every design is yours, and your widgets are updating.' : words.subtitle}
          </AppText>
        </Animated.View>

        <View style={styles.benefits}>
          {benefits(legacyUnlimited).map((benefit, i) => (
            <Animated.View key={benefit.title} entering={enter(2 + i)} style={styles.benefit}>
              <IconBadge icon={benefit.icon} colour={benefit.colour} size={44} />
              <View style={styles.flex}>
                <AppText variant="bodyStrong">
                  {benefit.em ? (
                    <>
                      <Em>{benefit.em}</Em>{' '}
                    </>
                  ) : null}
                  {benefit.title}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {benefit.detail}
                </AppText>
              </View>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={enter(6)} style={styles.section}>
          {pro || unlocked ? null : !purchasesSupported && !PREVIEW ? (
            <Card style={styles.card}>
              <AppText variant="bodyStrong">Pro can’t be bought in this build</AppText>
              <AppText tone="secondary">
                This copy of Days Tracker isn’t connected to Google Play’s billing. Everything free keeps working; the version from Google Play can unlock
                Pro.
              </AppText>
            </Card>
          ) : plans.status === 'loading' ? (
            <View style={styles.plans} accessibilityLabel="Loading plans">
              {[0, 1].map((i) => (
                <View key={i} style={[styles.plan, styles.skeleton, { backgroundColor: colors.surfaceMuted }]} />
              ))}
            </View>
          ) : plans.status === 'failed' || available.length === 0 ? (
            <Card style={styles.card}>
              <AppText variant="bodyStrong">Connect to the internet to see plans</AppText>
              <AppText tone="secondary">Prices come from Google Play. Everything free keeps working meanwhile.</AppText>
              <Button
                label="Try again"
                variant="secondary"
                onPress={() => {
                  setPlans({ status: 'loading' });
                  setAttempt((n) => n + 1);
                }}
              />
            </Card>
          ) : (
            <>
              {PREVIEW ? (
                <View style={[styles.previewNote, { backgroundColor: colors.surfaceMuted }]}>
                  <Icon name="science" color={colors.textSecondary} size={18} />
                  <AppText variant="caption" tone="secondary" style={styles.flex}>
                    Test build: sample prices. Nothing can be bought here.
                  </AppText>
                </View>
              ) : null}
              <View style={styles.plans} accessibilityRole="radiogroup" accessibilityLabel="Plans">
                {available.map((plan) => (
                  <PlanCard key={plan.id} plan={plan} selected={plan.id === chosen?.id} onPress={() => setChosenId(plan.id)} />
                ))}
              </View>
            </>
          )}
          <AppText variant="caption" tone="secondary" style={styles.centered}>
            Payment is through Google Play. Pro never reads your days.
          </AppText>
        </Animated.View>
      </ScrollView>

      <View
        onLayout={(event) => setPanelHeight(event.nativeEvent.layout.height)}
        style={[styles.panel, { backgroundColor: colors.background, paddingBottom: insets.bottom + spacing.sm }]}
      >
        <View
          pointerEvents="none"
          style={[styles.panelFade, { backgroundImage: `linear-gradient(180deg, ${colors.background}00 0%, ${colors.background} 100%)` }]}
        />
        {outcome ? (
          <OutcomeCard outcome={outcome} busy={busy !== null} onRestore={restorePurchases} onCheck={checkAgain} onRetry={purchase} />
        ) : null}
        {pro || unlocked ? (
          <>
            <Button label="Done" onPress={close} />
            {pro && access.kind === 'pro' && access.expiresAt !== null ? (
              <Button label="Manage subscription" variant="secondary" onPress={() => void manageSubscriptions()} />
            ) : null}
          </>
        ) : selling && plans.status !== 'failed' && (plans.status === 'loading' || chosen) ? (
          <>
            <Cta
              label={chosen ? planCopy(chosen).action : 'Unlock Pro'}
              onPress={() => void purchase()}
              busy={busy === 'buy'}
              disabled={!chosen || busy !== null}
            />
            {chosen ? (
              <AppText variant="caption" tone="secondary" style={styles.centered}>
                {planCopy(chosen).terms}
              </AppText>
            ) : null}
          </>
        ) : null}
        <View style={styles.links}>
          {!pro && !unlocked ? <FooterLink label="Continue free" onPress={close} /> : null}
          {terms ? <FooterLink label="Terms" onPress={() => void openBrowserAsync(terms).catch(() => {})} /> : null}
          <FooterLink label="Privacy" onPress={() => void openBrowserAsync(PRIVACY_POLICY_URL).catch(() => {})} />
        </View>
      </View>
    </View>
  );
}

/* The picture: a phone's home screen with four Pro widgets, one turning to another design every few seconds. */

const HERO_TURN_MS = 2400;
/** Half a turn, edge-on at the end of it. */
const FLIP_MS = 170;
/** Edge-on while the widget draws its new design. */
const REDRAW_MS = 220;
const FRAME = 7;
const WALL_PADDING = 14;
const GRID_GAP = 12;
const LABEL_HEIGHT = 22;
const STATUS_HEIGHT = 30;
const DOCK = ['call', 'chat', 'photo_camera', 'language'];

function Hero({ width, celebrate }: { width: number; celebrate: boolean }) {
  const { colors, accent, scheme, palette } = useTheme();
  const reduceMotion = useReducedMotion();
  const keys = useWidgetKeys();
  const [hero, setHero] = useState(HERO_START);
  const [time] = useState(() => new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }));

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setHero(nextHero), HERO_TURN_MS);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const phone = Math.min(width - screenPadding * 2 - 40, 300);
  const tile = Math.floor((phone - FRAME * 2 - WALL_PADDING * 2 - GRID_GAP) / 2);
  // The phone runs off the bottom into the page, under a fade, just past the top of its dock.
  const visible = FRAME + STATUS_HEIGHT + 2 * (tile + LABEL_HEIGHT) + GRID_GAP + 40;
  const wallpaper =
    scheme === 'dark'
      ? `linear-gradient(165deg, ${accent.soft} 0%, ${accent.tint} 100%)`
      : `linear-gradient(165deg, ${accent.soft} 0%, ${accent.strong} 100%)`;

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(520)}
      style={[styles.hero, { height: visible }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.phone, { width: phone, padding: FRAME, backgroundColor: scheme === 'dark' ? colors.surfaceMuted : colors.inverse }]}>
        <View style={[styles.wallpaper, { backgroundImage: wallpaper, paddingHorizontal: WALL_PADDING, height: visible + 40 }]}>
          <View style={[styles.status, { height: STATUS_HEIGHT }]}>
            <Text style={[styles.statusText, { color: colors.onPhoto }]}>{time}</Text>
            <View style={styles.statusIcons}>
              {['signal_cellular_alt', 'wifi', 'battery_full'].map((icon) => (
                <Icon key={icon} name={icon} color={colors.onPhoto} size={14} />
              ))}
            </View>
          </View>
          <View style={[styles.grid, { gap: GRID_GAP }]}>
            {hero.slots.map((design, slot) => (
              <HeroTile key={slot} design={design} size={tile} itemKey={heroKey(slot, keys)} theme={scheme} />
            ))}
          </View>
          <View style={styles.dock}>
            {DOCK.map((icon) => (
              <View key={icon} style={[styles.dockIcon, { backgroundColor: colors.photoTrack }]}>
                <Icon name={icon} color={colors.onPhoto} size={20} />
              </View>
            ))}
          </View>
        </View>
      </View>
      <View style={[styles.heroFade, { backgroundImage: `linear-gradient(180deg, ${colors.background}00 0%, ${colors.background} 100%)` }]} />
      {celebrate ? (
        <CelebrationBurst colours={[accent.strong, palette.sky.strip, palette.butter.strip, palette.rose.strip, palette.mint.strip]} spread={190} />
      ) : null}
    </Animated.View>
  );
}

/** One widget on the picture's home screen, with its design's name under it like an app's. Turns over to change design. */
function HeroTile({ design, size, itemKey, theme }: { design: WidgetStyleId; size: number; itemKey: string; theme: ColorScheme }) {
  const { colors } = useTheme();
  const turn = useSharedValue(0);
  const [shown, setShown] = useState(design);
  const last = useRef(design);

  useEffect(() => {
    if (last.current === design) return;
    last.current = design;
    let back: ReturnType<typeof setTimeout> | undefined;
    turn.set(withTiming(90, { duration: FLIP_MS, easing: Easing.in(Easing.quad) }));
    const swap = setTimeout(() => {
      setShown(design);
      back = setTimeout(() => {
        turn.set(withSequence(withTiming(-90, { duration: 0 }), withTiming(0, { duration: 340, easing: Easing.out(Easing.back(1.5)) })));
      }, REDRAW_MS);
    }, FLIP_MS);
    return () => {
      clearTimeout(swap);
      clearTimeout(back);
    };
  }, [design, turn]);

  const flip = useAnimatedStyle(() => ({ transform: [{ perspective: 700 }, { rotateY: `${turn.get()}deg` }] }));

  return (
    <Animated.View style={[styles.tile, { width: size }, flip]}>
      <ScaledPreview size="small" width={size} setup={{ keys: [itemKey], theme, background: 'paper', layout: 'detailed', style: shown }} />
      <Text numberOfLines={1} style={[styles.tileLabel, { color: colors.onPhoto, textShadowColor: colors.photoTextShadow }]}>
        {widgetStyle(shown).name}
      </Text>
    </Animated.View>
  );
}

function PlanCard({ plan, selected, onPress }: { plan: Plan; selected: boolean; onPress: () => void }) {
  const { colors, accent } = useTheme();
  const copy = planCopy(plan);
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${copy.title}, ${copy.price} ${copy.period}. ${copy.note}`}
      onPress={() => {
        if (!selected) haptics.tap();
        onPress();
      }}
      style={[
        styles.plan,
        { backgroundColor: selected ? accent.tint : colors.surface, borderColor: selected ? accent.strong : colors.border },
        selected ? [styles.planSelected, { boxShadow: colors.cardShadow }] : null,
      ]}
    >
      <Icon name={selected ? 'radio_button_checked' : 'radio_button_unchecked'} color={selected ? accent.strong : colors.textSecondary} size={24} />
      <View style={styles.flex}>
        <AppText variant="title" style={styles.planTitle}>
          {copy.title}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {copy.note}
        </AppText>
      </View>
      <View style={styles.price}>
        <AppText style={styles.priceText}>{copy.price}</AppText>
        <AppText variant="caption" tone="secondary">
          {copy.period}
        </AppText>
      </View>
      {copy.badge ? (
        <View style={[styles.badge, { backgroundColor: accent.strong }]}>
          <AppText variant="stripLabel" style={{ color: accent.onStrong }}>
            {copy.badge}
          </AppText>
        </View>
      ) : null}
    </PressableScale>
  );
}

/** The big button, with a light passing over it now and then. */
function Cta({ label, onPress, busy, disabled }: { label: string; onPress: () => void; busy: boolean; disabled: boolean }) {
  const { colors, accent } = useTheme();
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || width === 0) return;
    sweep.set(
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withDelay(2200, withTiming(1, { duration: 950, easing: Easing.inOut(Easing.quad) }))), -1),
    );
    return () => cancelAnimation(sweep);
  }, [reduceMotion, width, sweep]);

  const shine = useAnimatedStyle(() => ({ transform: [{ translateX: -SHINE_WIDTH + sweep.get() * (width + SHINE_WIDTH * 2) }, { skewX: '-20deg' }] }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      scaleTo={0.97}
      style={[styles.cta, { backgroundColor: accent.strong, opacity: disabled && !busy ? 0.45 : 1 }]}
    >
      {reduceMotion ? null : (
        <Animated.View
          pointerEvents="none"
          style={[styles.shine, { backgroundImage: `linear-gradient(90deg, transparent 0%, ${colors.photoTrack} 50%, transparent 100%)` }, shine]}
        />
      )}
      {busy ? (
        <ActivityIndicator color={accent.onStrong} />
      ) : (
        <>
          <Text style={[styles.ctaText, { color: accent.onStrong }]}>{label}</Text>
          <Icon name="arrow_forward" color={accent.onStrong} size={22} />
        </>
      )}
    </PressableScale>
  );
}

const SHINE_WIDTH = 70;

function OutcomeCard({
  outcome,
  busy,
  onRestore,
  onCheck,
  onRetry,
}: {
  outcome: Outcome;
  busy: boolean;
  onRestore: () => Promise<void>;
  onCheck: () => Promise<void>;
  onRetry: () => Promise<void>;
}) {
  const { accent } = useTheme();
  const { title, message } = outcomeCopy(outcome);
  return (
    <Card style={styles.card} tint={outcome.kind === 'unlocked' ? accent.tint : undefined} accessibilityLiveRegion="polite">
      <AppText variant="bodyStrong">{title}</AppText>
      <AppText tone="secondary">{message}</AppText>
      {outcome.kind === 'checking' ? <Button label="Check again" variant="secondary" busy={busy} disabled={busy} onPress={() => void onCheck()} /> : null}
      {outcome.kind === 'checking' || outcome.kind === 'alreadyOwned' ? (
        <Button label="Restore purchases" variant="secondary" disabled={busy} onPress={() => void onRestore()} />
      ) : null}
      {outcome.kind === 'error' && outcome.retry ? <Button label="Try again" variant="secondary" disabled={busy} onPress={() => void onRetry()} /> : null}
    </Card>
  );
}

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.footerLink}>
      <AppText variant="label" tone="secondary" style={styles.underline}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding - spacing.xs,
    minHeight: 48,
  },
  hero: {
    alignItems: 'center',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  phone: {
    borderRadius: 40,
  },
  wallpaper: {
    borderRadius: 33,
    overflow: 'hidden',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  statusText: {
    fontFamily: fonts.sansSemibold,
    fontSize: 12,
  },
  statusIcons: {
    flexDirection: 'row',
    gap: 3,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  tile: {
    alignItems: 'center',
    gap: 5,
  },
  tileLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    lineHeight: 15,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  dock: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: spacing.xl,
  },
  dockIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 96,
  },
  header: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: screenPadding,
    marginTop: -spacing.lg,
  },
  kicker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.chip,
  },
  title: {
    fontSize: 32,
    lineHeight: 37,
  },
  centered: {
    textAlign: 'center',
  },
  benefits: {
    gap: spacing.lg,
    paddingHorizontal: screenPadding,
    marginTop: spacing.xl,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  section: {
    gap: spacing.lg,
    paddingHorizontal: screenPadding,
    marginTop: spacing.xxl,
  },
  card: {
    gap: spacing.md,
  },
  previewNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.row,
  },
  plans: {
    gap: spacing.lg,
  },
  plan: {
    minHeight: 84,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.card,
  },
  planSelected: {
    borderWidth: 2,
    paddingHorizontal: spacing.lg - 1,
    paddingVertical: spacing.lg - 1,
  },
  planTitle: {
    fontFamily: fonts.sansSemibold,
  },
  price: {
    alignItems: 'flex-end',
  },
  priceText: {
    fontFamily: fonts.titles,
    fontSize: 22,
    lineHeight: 27,
  },
  badge: {
    position: 'absolute',
    top: -11,
    right: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: radii.chip,
  },
  skeleton: {
    borderWidth: 0,
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingHorizontal: screenPadding,
  },
  panelFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -28,
    height: 28,
  },
  cta: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.chip,
    overflow: 'hidden',
  },
  ctaText: {
    fontFamily: fonts.sansSemibold,
    fontSize: 17,
    lineHeight: 22,
  },
  shine: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    left: 0,
    width: SHINE_WIDTH,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: spacing.xl,
  },
  footerLink: {
    minHeight: 40,
    justifyContent: 'center',
  },
  underline: {
    textDecorationLine: 'underline',
  },
});
