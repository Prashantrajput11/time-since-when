import { Image } from 'expo-image';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme';

// Google's own look, not our tokens: https://developers.google.com/identity/branding-guidelines
const LOOK = {
  light: { fill: '#FFFFFF', stroke: '#747775', text: '#1F1F1F' },
  dark: { fill: '#131314', stroke: '#8E918F', text: '#E3E3E3' },
};

/** 'Continue with Google'. */
/** `compact`: Google's smaller size, for a row that's only a reminder. Same logo, colours and words. */
export function GoogleButton({ busy, onPress, compact }: { busy: boolean; onPress: () => void; compact?: boolean }) {
  const { scheme, colors } = useTheme();
  const look = LOOK[scheme];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      accessibilityState={{ disabled: busy, busy }}
      android_ripple={{ color: colors.ripple }}
      disabled={busy}
      onPress={onPress}
      style={[styles.button, compact && styles.compact, { backgroundColor: look.fill, borderColor: look.stroke }]}
    >
      {busy ? (
        <ActivityIndicator color={look.text} />
      ) : (
        <>
          <Image source={require('@/assets/images/google-g.svg')} style={compact ? styles.logoCompact : styles.logo} accessible={false} />
          <Text style={[styles.label, compact && styles.labelCompact, { color: look.text }]}>Continue with Google</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 24,
    overflow: 'hidden',
  },
  compact: {
    minHeight: 40,
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  logo: {
    width: 20,
    height: 20,
  },
  logoCompact: {
    width: 18,
    height: 18,
  },
  label: {
    fontFamily: Platform.select({ android: 'sans-serif-medium' }),
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 20,
  },
  labelCompact: {
    fontSize: 14,
  },
});
