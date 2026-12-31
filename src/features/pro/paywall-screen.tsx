import { useLocalSearchParams, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Em } from '@/components/app-text';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { WIDGET_STYLES } from '@/features/widgets/widget-styles';
import { haptics } from '@/lib/haptics';
import { PRIVACY_POLICY_URL, TERMS_URL } from '@/lib/links';
import { buy, getPlans, manageSubscriptions, purchasesSupported, restore, type Plan } from '@/services/purchases';
import { WidgetPreview } from '@/services/widgets';
import { radii, screenPadding, spacing, useTheme } from '@/theme';

import { benefits, headline, orderPlans, outcomeCopy, outcomeOf, paywallSource, planCopy, proStatus, type Outcome } from './paywall';
import { usePro } from './pro-provider';

const PRO_DESIGNS = WIDGET_STYLES.filter((style) => style.tier === 'pro');

type Plans = { status: 'loading' } | { status: 'ready'; plans: Plan[] } | { status: 'failed' };

/**
 * Days Tracker Pro (docs/PRD-2.0.md §9.3). Closing and "Continue free" work from
 * the first frame; prices are only the store's own; nothing unlocks until the
 * store's answer says Pro. Opened over the screen that asked, so closing (or
 * unlocking) goes straight back to it, with nothing saved on its behalf.
 */
export function PaywallScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const source = paywallSource(from);
  const { access, pro, legacyUnlimited, applyCustomerInfo, refresh } = usePro();
  const [attempt, setAttempt] = useState(0);
  const [plans, setPlans] = useState<Plans>(purchasesSupported ? { status: 'loading' } : { status: 'ready', plans: [] });
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | 'check' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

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
  const { title, subtitle } = headline(source);
  const terms = TERMS_URL;

  const settle = (next: Outcome | null) => {
    setOutcome(next);
    if (next?.kind === 'unlocked') haptics.success();
  };

  const purchase = async () => {
    if (!chosen || busy) return;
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
      <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
        <IconButton icon="close" label="Close" onPress={close} />
        <Pressable accessibilityRole="button" onPress={close} hitSlop={12} style={styles.free}>
          <AppText variant="label" tone="secondary">
            {pro ? 'Done' : 'Continue free'}
          </AppText>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}>
        <View style={styles.header}>
          <AppText variant="kicker" style={{ color: accent.strong }}>
            Days Tracker Pro
          </AppText>
          <AppText variant="heading" accessibilityRole="header">
            {title.split(' ').slice(0, -1).join(' ')} <Em>{title.split(' ').at(-1)}</Em>
          </AppText>
          <AppText tone="secondary">{subtitle}</AppText>
        </View>

        {WidgetPreview ? <Gallery /> : null}

        <View style={styles.benefits}>
          {benefits(legacyUnlimited).map((line) => (
            <View key={line} style={styles.benefit}>
              <Icon name="check_circle" color={accent.strong} size={20} />
              <AppText style={styles.flex}>{line}</AppText>
            </View>
          ))}
        </View>

        {pro ? (
          <Card style={styles.card}>
            <AppText variant="bodyStrong">You have Pro</AppText>
            <AppText tone="secondary">{proStatus(access, pro)}</AppText>
            {access.kind === 'pro' && access.expiresAt !== null ? (
              <Button label="Manage subscription" variant="secondary" onPress={() => void manageSubscriptions()} />
            ) : null}
          </Card>
        ) : !purchasesSupported ? (
          <Card style={styles.card}>
            <AppText variant="bodyStrong">Pro can’t be bought in this build</AppText>
            <AppText tone="secondary">
              This copy of Days Tracker isn’t connected to Google Play’s billing. Everything free keeps working; the version from Google Play can unlock Pro.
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
          <View style={styles.plans} accessibilityRole="radiogroup" accessibilityLabel="Plans">
            {available.map((plan) => {
              const copy = planCopy(plan);
              const selected = plan.id === chosen?.id;
              return (
                <Pressable
                  key={plan.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${copy.title}, ${copy.price}. ${copy.note}`}
                  onPress={() => setChosenId(plan.id)}
                  style={[
                    styles.plan,
                    { backgroundColor: colors.surface, borderColor: selected ? accent.strong : colors.border },
                    selected && styles.planSelected,
                  ]}
                >
                  <Icon name={selected ? 'radio_button_checked' : 'radio_button_unchecked'} color={selected ? accent.strong : colors.textSecondary} size={22} />
                  <View style={styles.flex}>
                    <AppText variant="title">{copy.title}</AppText>
                    <AppText variant="caption" tone="secondary">
                      {copy.note}
                    </AppText>
                  </View>
                  <AppText variant="bodyStrong">{copy.price}</AppText>
                </Pressable>
              );
            })}
          </View>
        )}

        {outcome ? <OutcomeCard outcome={outcome} busy={busy !== null} onClose={close} onRestore={restorePurchases} onCheck={checkAgain} onRetry={purchase} /> : null}

        {!pro && purchasesSupported && chosen && outcome?.kind !== 'unlocked' ? (
          <Button label={planCopy(chosen).action} onPress={() => void purchase()} busy={busy === 'buy'} disabled={busy !== null} />
        ) : null}

        <View style={styles.footer}>
          {purchasesSupported ? <FooterLink label="Restore purchases" onPress={() => void restorePurchases()} disabled={busy !== null} /> : null}
          {terms ? <FooterLink label="Terms of use" onPress={() => void openBrowserAsync(terms).catch(() => {})} /> : null}
          <FooterLink label="Privacy policy" onPress={() => void openBrowserAsync(PRIVACY_POLICY_URL).catch(() => {})} />
        </View>
        <AppText variant="caption" tone="secondary" style={styles.centered}>
          Payment is through Google Play. Your days stay on your phone; Pro never reads them.
        </AppText>
      </ScrollView>
    </View>
  );
}

/** The Pro designs, drawn by the widgets themselves with the user's days. Pictures only. */
function Gallery() {
  if (!WidgetPreview) return null;
  const Preview = WidgetPreview;
  const scale = 0.72;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery} importantForAccessibility="no-hide-descendants">
      {PRO_DESIGNS.map((design) => (
        <View key={design.id} style={styles.galleryItem}>
          <View style={{ width: 150 * scale, height: 150 * scale }}>
            <Preview
              size="small"
              setup={{ keys: [], theme: 'system', background: 'paper', layout: 'detailed', style: design.id }}
              style={{ width: 150, height: 150, transform: [{ scale }], transformOrigin: 'top left' }}
            />
          </View>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {design.name}
          </AppText>
        </View>
      ))}
    </ScrollView>
  );
}

function OutcomeCard({
  outcome,
  busy,
  onClose,
  onRestore,
  onCheck,
  onRetry,
}: {
  outcome: Outcome;
  busy: boolean;
  onClose: () => void;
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
      {outcome.kind === 'unlocked' ? <Button label="Done" onPress={onClose} /> : null}
      {outcome.kind === 'checking' ? <Button label="Check again" variant="secondary" busy={busy} disabled={busy} onPress={() => void onCheck()} /> : null}
      {outcome.kind === 'checking' || outcome.kind === 'alreadyOwned' ? (
        <Button label="Restore purchases" variant="secondary" disabled={busy} onPress={() => void onRestore()} />
      ) : null}
      {outcome.kind === 'error' && outcome.retry ? <Button label="Try again" variant="secondary" disabled={busy} onPress={() => void onRetry()} /> : null}
    </Card>
  );
}

function FooterLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={8} style={styles.footerLink}>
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
    paddingHorizontal: spacing.sm,
  },
  free: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  content: {
    paddingHorizontal: screenPadding,
    gap: spacing.xl,
  },
  header: {
    gap: spacing.sm,
  },
  gallery: {
    gap: spacing.md,
  },
  galleryItem: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  benefits: {
    gap: spacing.md,
  },
  benefit: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
  },
  card: {
    gap: spacing.md,
  },
  plans: {
    gap: spacing.md,
  },
  plan: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderRadius: radii.card,
  },
  planSelected: {
    borderWidth: 2,
    padding: spacing.lg - 1,
  },
  skeleton: {
    borderWidth: 0,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  footerLink: {
    minHeight: 48,
    justifyContent: 'center',
  },
  underline: {
    textDecorationLine: 'underline',
  },
  centered: {
    textAlign: 'center',
  },
});
