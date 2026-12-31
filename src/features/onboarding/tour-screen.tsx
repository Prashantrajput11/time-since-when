import { Redirect, useFocusEffect, useRouter, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Em } from '@/components/app-text';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconBadge } from '@/components/icon-badge';
import type { CivilDate } from '@/domain/calculations';
import type { IconName, PaletteKey } from '@/domain/models';
import { ActivityCard } from '@/features/activities/activity-card';
import { describeActivity } from '@/features/activities/activity-view';
import { RestoreCard } from '@/features/backup/backup-cards';
import { EventCard } from '@/features/events/event-card';
import { describeEvent } from '@/features/events/event-view';
import { exampleEvents, exampleRoutine } from '@/features/home/examples';
import { QuickStarts } from '@/features/home/quick-starts';
import { TOUR_STARTS, type Idea } from '@/features/ideas/ideas';
import { PRO_LAUNCHED } from '@/features/pro/config';
import { usePro } from '@/features/pro/pro-provider';
import { ScaledPreview } from '@/features/widgets/scaled-preview';
import { DEFAULT_NEW_STYLE, widgetStyle, type WidgetStyleId } from '@/features/widgets/widget-styles';
import { useToday } from '@/hooks/use-today';
import { saveOnboarding, useActivities, useBackupAccount, useEvents, useOnboarding, type OnboardingStep } from '@/services/database';
import { purchasesSupported } from '@/services/purchases';
import { canPinWidgets, pinWidget, useWidgetsHave, widgetsSupported, type WidgetSetup } from '@/services/widgets';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { afterWidget, needsTour, offersPro, tourScreen, type TourView } from './onboarding-flow';

const GAP = spacing.md;

/** The first-run tour: welcome, what to track, the usual form, the widget, then Pro or Home. See onboarding-flow.ts. */
export function TourScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const state = useOnboarding();
  const events = useEvents();
  const activities = useActivities();
  const account = useBackupAccount();
  const { pro, legacyUnlimited } = usePro();
  const leaving = useRef(false);
  // Opened after the tour ended (an old link): just go Home. A tour ending while open leaves by itself, below.
  const [endedBefore] = useState(() => !needsTour(state));

  const ready = events.status === 'ready' && activities.status === 'ready';
  const items = ready
    ? [
        ...events.data.map((event) => ({ key: `event:${event.id}`, at: event.createdAt })),
        ...activities.data.map(({ activity }) => ({ key: `activity:${activity.id}`, at: activity.createdAt })),
      ]
        .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
        .map((item) => item.key)
    : [];
  const offerPro = offersPro({ proLaunched: PRO_LAUNCHED, purchasesSupported, legacyUnlimited, pro });
  const screen: TourView | null = ready ? tourScreen(state, { items, signedIn: account !== null, widgetsSupported, offerPro }) : null;
  const itemKey = screen?.kind === 'widget' ? screen.itemKey : null;

  /** Ends the tour (a finished one is never shown again), then leaves for the paywall or Home. */
  const finish = useCallback(
    async (how: 'completed' | 'skipped', to: 'pro' | 'home') => {
      if (leaving.current) return;
      leaving.current = true;
      // Saved before leaving, so Home doesn't send the user straight back.
      await saveOnboarding(db, { status: how, at: new Date().toISOString() }).catch(() => {});
      router.replace(to === 'pro' ? { pathname: '/pro', params: { from: 'onboarding' } } : '/');
    },
    [db, router],
  );
  const go = useCallback(
    (step: OnboardingStep) => {
      void saveOnboarding(db, { status: 'inProgress', step, itemKey }).catch(() => {});
    },
    [db, itemKey],
  );
  const skip = () => void finish('skipped', 'home');

  const pending = screen?.kind === 'finish' && needsTour(state) ? screen.to : null;
  useEffect(() => {
    if (pending) void finish('completed', pending);
  }, [pending, finish]);

  // Back goes a step back; from the welcome it leaves the app, which opens here again next time.
  // Only while the tour is in front: the form opened over it handles its own Back.
  const kind = screen?.kind ?? null;
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (kind === 'intent') go('welcome');
        else if (kind === 'widget') void finish('completed', afterWidget({ offerPro }));
        else BackHandler.exitApp();
        return true;
      });
      return () => subscription.remove();
    }, [kind, offerPro, go, finish]),
  );

  if (endedBefore) return <Redirect href="/" />;
  if (!screen || screen.kind === 'finish') return <View style={[styles.screen, { backgroundColor: colors.background }]} />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.topRow, { paddingTop: insets.top + spacing.sm }]}>
        {screen.kind === 'intent' ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={12} onPress={() => go('welcome')} style={styles.topButton}>
            <Icon name="arrow_back" color={colors.text} size={24} />
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Skip the introduction" hitSlop={12} onPress={skip} style={styles.topButton}>
          <AppText variant="label" tone="secondary">
            Skip
          </AppText>
        </Pressable>
      </View>
      <Animated.View key={screen.kind} entering={reduceMotion ? undefined : FadeIn.duration(220)} style={styles.screen}>
        {screen.kind === 'welcome' ? (
          <Welcome onContinue={() => go('intent')} bottom={insets.bottom} />
        ) : screen.kind === 'intent' ? (
          <Intent bottom={insets.bottom} />
        ) : (
          <WidgetStep itemKey={screen.itemKey} bottom={insets.bottom} onDone={() => void finish('completed', afterWidget({ offerPro }))} />
        )}
      </Animated.View>
    </View>
  );
}

function useWidths() {
  const { width } = useWindowDimensions();
  const full = width - 2 * screenPadding;
  return { full, half: Math.floor((full - GAP) / 2) };
}

/** 1: what the app is, three made-up pages, and a way back in for anyone who used it before. Writes nothing. */
function Welcome({ onContinue, bottom }: { onContinue: () => void; bottom: number }) {
  const today = useToday();
  const widths = useWidths();
  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.words}>
          <AppText variant="kicker" tone="accent">
            Days Tracker
          </AppText>
          <AppText variant="display" accessibilityRole="header">
            Every day has a <Em>story</Em>.
          </AppText>
          <AppText tone="secondary">
            Count down to what’s coming, count up from what changed things, and keep up with what comes round again.
          </AppText>
        </View>
        <Examples today={today} width={widths.half} />
        <RestoreCard />
      </ScrollView>
      <Footer bottom={bottom}>
        <Button label="Continue" onPress={onContinue} />
      </Footer>
    </>
  );
}

/** A countdown, a since day and a routine, through the real cards. Pictures: not saved, not tappable. */
function Examples({ today, width }: { today: CivilDate; width: number }) {
  const [, birthday, together] = exampleEvents(today).map((event) => describeEvent(event, today));
  const routine = exampleRoutine(today);
  const activity = describeActivity(routine.activity, routine.logs, today);
  return (
    <View accessible accessibilityLabel="Examples: a birthday countdown, a since day and a haircut routine">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.examples} style={styles.bleed}>
        <View style={{ width }} importantForAccessibility="no-hide-descendants">
          <EventCard view={birthday} width={width} />
        </View>
        <View style={{ width }} importantForAccessibility="no-hide-descendants">
          <EventCard view={together} width={width} />
        </View>
        <View style={{ width }} importantForAccessibility="no-hide-descendants">
          <ActivityCard view={activity} width={width} />
        </View>
      </ScrollView>
    </View>
  );
}

interface Choice {
  label: string;
  hint: string;
  icon: IconName;
  colour: PaletteKey;
  href: Href;
}

const CHOICES: readonly Choice[] = [
  { label: 'An upcoming event', hint: 'A trip, a birthday, a deadline', icon: 'hourglass_top', colour: 'sky', href: { pathname: '/event/new', params: { type: 'countdown', tour: '1' } } },
  { label: 'A meaningful date', hint: 'Together, a move, a new job', icon: 'history', colour: 'rose', href: { pathname: '/event/new', params: { type: 'since', tour: '1' } } },
  { label: 'A routine', hint: 'A haircut, watering the plants', icon: 'autorenew', colour: 'sage', href: { pathname: '/activity/new', params: { tour: '1' } } },
];

/** The usual form, filled in from an idea, that comes back to the tour once saved. */
const ideaHref = (idea: Idea): Href =>
  idea.kind === 'activity'
    ? { pathname: '/activity/new', params: { idea: idea.id, tour: '1' } }
    : { pathname: '/event/new', params: { type: idea.kind, idea: idea.id, tour: '1' } };

/** 2: what to track, as three kinds or six quick starts. Each opens the usual form (3). */
function Intent({ bottom }: { bottom: number }) {
  const router = useRouter();
  const { colors } = useTheme();
  const widths = useWidths();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom + spacing.xxl }]}>
      <View style={styles.words}>
        <AppText variant="kicker" tone="accent">
          Your first day
        </AppText>
        <AppText variant="display" accessibilityRole="header">
          What would you like to <Em>track</Em>?
        </AppText>
      </View>
      <View style={styles.choices}>
        {CHOICES.map((choice) => (
          <Pressable
            key={choice.label}
            accessibilityRole="button"
            accessibilityLabel={`${choice.label}. ${choice.hint}`}
            android_ripple={{ color: colors.ripple }}
            onPress={() => router.push(choice.href)}
            style={[styles.choice, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <IconBadge icon={choice.icon} colour={choice.colour} />
            <View style={styles.flex}>
              <AppText variant="title">{choice.label}</AppText>
              <AppText variant="caption" tone="secondary">
                {choice.hint}
              </AppText>
            </View>
            <Icon name="chevron_right" color={colors.textTertiary} size={22} />
          </Pressable>
        ))}
      </View>
      <QuickStarts width={widths.full} ideas={TOUR_STARTS} onPick={(idea) => router.push(ideaHref(idea))} />
    </ScrollView>
  );
}

const TOUR_STYLES: readonly WidgetStyleId[] = [DEFAULT_NEW_STYLE, 'minimal'];

/** 4: the first day as a widget, in the two free designs, with "Add to home screen" or Later. Nothing required. */
function WidgetStep({ itemKey, bottom, onDone }: { itemKey: string; bottom: number; onDone: () => void }) {
  const { colors, accent } = useTheme();
  const widths = useWidths();
  const [styleId, setStyleId] = useState<WidgetStyleId>(DEFAULT_NEW_STYLE);
  const [canPin] = useState(canPinWidgets);
  const [asked, setAsked] = useState<'shown' | 'refused' | null>(null);
  // Until the widgets have the new day, a preview would show examples instead: wait for it.
  const drawn = useWidgetsHave(itemKey);
  const setupFor = (style: WidgetStyleId): WidgetSetup => ({ keys: [itemKey], theme: 'system', background: 'paper', layout: 'detailed', style });
  const previewWidth = widths.half - spacing.md * 2;

  const add = async () => {
    const shown = await pinWidget('small', setupFor(styleId)).catch(() => false);
    setAsked(shown ? 'shown' : 'refused');
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.words}>
          <AppText variant="kicker" tone="accent">
            Saved
          </AppText>
          <AppText variant="display" accessibilityRole="header">
            Keep it on your <Em>home screen</Em>
          </AppText>
          <AppText tone="secondary">A widget counts the days by itself, even when the app is closed. Pick a look.</AppText>
        </View>
        <View style={styles.designs} accessibilityRole="radiogroup">
          {TOUR_STYLES.map((id) => {
            const selected = id === styleId;
            const info = widgetStyle(id);
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${info.name}. ${info.description}`}
                onPress={() => setStyleId(id)}
                style={[
                  styles.design,
                  { width: widths.half, backgroundColor: colors.surface, borderColor: selected ? accent.strong : colors.border },
                  selected && styles.designSelected,
                ]}
              >
                {drawn ? (
                  <ScaledPreview size="small" setup={setupFor(id)} width={previewWidth} />
                ) : (
                  <View style={[styles.previewWait, { width: previewWidth, height: previewWidth, backgroundColor: colors.surfaceMuted }]} />
                )}
                <AppText variant="label" numberOfLines={1}>
                  {info.name}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {asked === 'shown' ? (
          <AppText tone="secondary">Look for it on your home screen. You can change it any time: touch and hold it, then open its settings.</AppText>
        ) : !canPin || asked === 'refused' ? (
          <AppText tone="secondary">
            To add it, touch and hold an empty spot on your home screen, tap Widgets, and find Days Tracker.
          </AppText>
        ) : null}
      </ScrollView>
      <Footer bottom={bottom}>
        {canPin && asked !== 'shown' ? <Button label="Add to home screen" icon="add" onPress={() => void add()} /> : null}
        <Button label={asked === 'shown' || !canPin ? 'Continue' : 'Later'} variant={canPin && asked !== 'shown' ? 'secondary' : 'primary'} onPress={onDone} />
      </Footer>
    </>
  );
}

function Footer({ bottom, children }: { bottom: number; children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.footer, { paddingBottom: bottom + spacing.lg, borderTopColor: colors.border, backgroundColor: colors.background }]}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding - spacing.sm,
  },
  topButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  content: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
  words: {
    gap: spacing.sm,
  },
  bleed: {
    marginHorizontal: -screenPadding,
  },
  examples: {
    gap: GAP,
    paddingHorizontal: screenPadding,
  },
  choices: {
    gap: spacing.sm,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.page,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  designs: {
    flexDirection: 'row',
    gap: GAP,
  },
  design: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.page,
    borderWidth: StyleSheet.hairlineWidth,
  },
  designSelected: {
    borderWidth: 2,
  },
  previewWait: {
    borderRadius: radii.page,
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: screenPadding,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
