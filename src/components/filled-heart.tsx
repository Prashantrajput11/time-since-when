import { StyleSheet, View } from 'react-native';

/**
 * A small solid heart, for "this is a favourite". The icon font only has the
 * outline, so it's drawn: a square turned on its corner with two circles on top.
 */
export function FilledHeart({ size = 14, color }: { size?: number; color: string }) {
  const side = size / (1 + Math.SQRT1_2);
  const half = side / 2;
  const lobe = side / (2 * Math.SQRT2);
  const height = side * (Math.SQRT1_2 + 1 / (2 * Math.SQRT2) + 0.5);
  const centreX = size / 2;
  const centreY = (size - height) / 2 + lobe + half;
  const shape = { position: 'absolute' as const, width: side, height: side, backgroundColor: color };
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.box, { width: size, height: size }]}>
      <View style={[shape, { left: centreX - half, top: centreY - half, transform: [{ rotate: '45deg' }] }]} />
      <View style={[shape, { borderRadius: half, left: centreX - lobe - half, top: centreY - lobe - half }]} />
      <View style={[shape, { borderRadius: half, left: centreX + lobe - half, top: centreY - lobe - half }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'relative',
  },
});
