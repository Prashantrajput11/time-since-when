import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { SectionHeader } from '@/components/section-header';
import type { IconName } from '@/domain/models';
import { manageSubscriptions, purchasesSupported, restore } from '@/services/purchases';
import { spacing, useTheme } from '@/theme';

import { PRO_LAUNCHED } from './config';
import { outcomeCopy, outcomeOf, proStatus } from './paywall';
import { usePro } from './pro-provider';

/** Settings → Days Tracker Pro: what this phone has, the paywall, restore and manage. Never opens anything by itself. */
export function ProSettings() {
  const router = useRouter();
  const { colors } = useTheme();
  const { access, pro, applyCustomerInfo } = usePro();
  const [restoring, setRestoring] = useState(false);
  if (!PRO_LAUNCHED) return null;

  const subscription = pro && access.kind === 'pro' && access.expiresAt !== null;

  const restorePurchases = async () => {
    if (restoring) return;
    setRestoring(true);
    const result = await restore();
    const proNow = result.kind === 'done' ? applyCustomerInfo(result.info) : false;
    setRestoring(false);
    const outcome = outcomeOf(result, proNow, 'restore');
    if (!outcome) return;
    if (outcome.kind === 'unlocked') return Alert.alert('Pro is back', 'Your purchase is restored on this phone.');
    const { title, message } = outcomeCopy(outcome);
    Alert.alert(title, message);
  };

  return (
    <View style={styles.section}>
      <SectionHeader title="Days Tracker Pro" />
      <Card flush>
        <Row icon="workspace_premium" label={pro ? 'Your plan' : 'See Days Tracker Pro'} value={purchasesSupported ? proStatus(access, pro) : 'Free'} onPress={() => router.push({ pathname: '/pro', params: { from: 'settings' } })} />
        {purchasesSupported ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row icon="restore" label={restoring ? 'Restoring…' : 'Restore purchases'} onPress={() => void restorePurchases()} />
          </>
        ) : null}
        {subscription ? (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Row icon="credit_card" label="Manage subscription" external onPress={() => void manageSubscriptions()} />
          </>
        ) : null}
      </Card>
    </View>
  );
}

function Row({ icon, label, value, external, onPress }: { icon: IconName; label: string; value?: string; external?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      android_ripple={{ color: colors.ripple }}
      onPress={onPress}
      style={styles.row}
    >
      <Icon name={icon} color={colors.textSecondary} size={22} />
      <View style={styles.flex}>
        <AppText variant="title">{label}</AppText>
        {value ? (
          <AppText variant="caption" tone="secondary">
            {value}
          </AppText>
        ) : null}
      </View>
      <Icon name={external ? 'north_east' : 'chevron_right'} color={colors.textTertiary} size={external ? 18 : 22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  flex: {
    flex: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: spacing.lg + 22 + spacing.md,
  },
});
