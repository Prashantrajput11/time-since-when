import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { fonts, proColors, radii } from '@/theme';

import { PRO_DESIGNS } from './pro-plans';
import { usePro } from './pro-state';
import { usePaywallDay } from './use-paywall-day';
import { FlipArt, NightArt } from './widget-art';

/** Settings' way into Days Tracker Pro: dark, like the paywall it opens. Hidden in builds without Pro. */
export function ProCard() {
  const router = useRouter();
  const { shown, isPro } = usePro();
  const day = usePaywallDay();
  if (!shown) return null;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={isPro ? 'Days Tracker Pro: you have Pro' : `Days Tracker Pro: ${PRO_DESIGNS} widget designs, your photos, stickers and fonts`}
      onPress={() => router.push('/pro')}
      style={styles.card}
    >
      <View pointerEvents="none" style={styles.glow} />
      <View style={styles.text}>
        <Text style={styles.kicker} maxFontSizeMultiplier={1.4}>
          DAYS TRACKER PRO
        </Text>
        <Text style={styles.title} maxFontSizeMultiplier={1.3}>
          {isPro ? 'Every design is ' : 'Every widget, '}
          <Text style={styles.titleEm}>{isPro ? 'yours' : 'every style'}</Text>
        </Text>
        <Text style={styles.body} maxFontSizeMultiplier={1.4}>
          {isPro ? 'Thank you for your support.' : `${PRO_DESIGNS} widget designs, gradient themes, your photos and more`}
        </Text>
      </View>
      <View style={styles.arts} importantForAccessibility="no-hide-descendants">
        <View style={[styles.art, styles.artBack]}>
          <NightArt day={day} size={60} />
        </View>
        <View style={[styles.art, styles.artFront]}>
          <FlipArt day={day} size={70} />
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 112,
    borderRadius: radii.card,
    overflow: 'hidden',
    backgroundColor: proColors.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingLeft: 18,
    paddingRight: 12,
  },
  glow: {
    position: 'absolute',
    right: -120,
    top: -140,
    width: 340,
    height: 320,
    backgroundImage: proColors.glow,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  kicker: {
    fontFamily: fonts.sansSemibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.6,
    color: proColors.accent,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 26,
    lineHeight: 29,
    color: proColors.text,
  },
  titleEm: {
    fontFamily: fonts.serifItalic,
    color: proColors.accent,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    color: proColors.body,
  },
  arts: {
    width: 104,
    height: 84,
  },
  art: {
    position: 'absolute',
    boxShadow: '0px 12px 20px -8px rgba(0, 0, 0, 0.8)',
  },
  artBack: {
    left: 0,
    top: 2,
    borderRadius: (24 * 60) / 176,
    transform: [{ rotate: '-9deg' }],
  },
  artFront: {
    right: 0,
    top: 10,
    borderRadius: (24 * 70) / 176,
    transform: [{ rotate: '6deg' }],
  },
});
