import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatCount } from '@/lib/format-date';
import { spacing, useTheme } from '@/theme';

import { AppText } from './app-text';
import { Card } from './card';

/** A row of small counts: 'UPCOMING 3 | SINCE 2'. */
export function StatTiles({ items }: { items: readonly { label: string; value: number }[] }) {
  const { colors } = useTheme();
  return (
    <Card style={styles.card}>
      {items.map((item, i) => (
        <Fragment key={item.label}>
          {i > 0 ? <View style={[styles.divider, { backgroundColor: colors.border }]} /> : null}
          <View style={styles.tile} accessible accessibilityLabel={`${item.label}: ${item.value}`}>
            <AppText variant="counterSmall" tone="accent">
              {formatCount(item.value)}
            </AppText>
            <AppText variant="kicker" tone="secondary">
              {item.label}
            </AppText>
          </View>
        </Fragment>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
  },
});
