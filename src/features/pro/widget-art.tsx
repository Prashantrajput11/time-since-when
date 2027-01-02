import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';

import { fonts } from '@/theme';

import { flipTiles, polaroidCaption, valueScale, type PaywallDay } from './paywall-day';

/*
 * Pictures of Pro widget designs, for the paywall. They follow the widget
 * studio's templates (docs/DECISIONS.md), drawn at 176 points and scaled to
 * `size`. Like the share card, they're pictures: they ignore the phone's text
 * size, and screen readers get the paywall's own description instead.
 */

const BASE = 176;

interface ArtProps {
  day: PaywallDay;
  size: number;
}

/** Lengths in the 176-point design, scaled. */
const scaler = (size: number) => (n: number) => (n * size) / BASE;

function Frame({ size, background, children }: { size: number; background: string; children: ReactNode }) {
  return <View style={{ width: size, height: size, borderRadius: scaler(size)(24), overflow: 'hidden', backgroundColor: background }}>{children}</View>;
}

function Line({ style, children, lines = 1 }: { style: TextStyle; children: ReactNode; lines?: number }) {
  return (
    <Text allowFontScaling={false} numberOfLines={lines} style={[styles.text, style]}>
      {children}
    </Text>
  );
}

const number = (fontSize: number, color: string): TextStyle => ({ fontFamily: fonts.numbers, fontSize, lineHeight: fontSize, color, letterSpacing: -fontSize * 0.02 });

/** Flip clock: a tile per digit on ink. */
export function FlipArt({ day, size }: ArtProps) {
  const u = scaler(size);
  const tiles = flipTiles(day.value);
  const word = tiles.length === 1 && tiles[0].length > 1;
  const tileWidth = word ? u(144) : u({ 1: 66, 2: 66, 3: 44, 4: 32 }[tiles.length] ?? 32);
  const digitSize = word ? u(66) * valueScale(day.value) : u({ 1: 66, 2: 66, 3: 48, 4: 36 }[tiles.length] ?? 36);
  return (
    <Frame size={size} background="#1C1B22">
      <View style={{ flex: 1, padding: u(16), gap: u(10) }}>
        <Line style={{ fontFamily: fonts.sansSemibold, fontSize: u(10), lineHeight: u(13), letterSpacing: u(1.4), color: '#9A96A0' }}>
          {day.unit.toUpperCase()}
        </Line>
        <View style={{ flexDirection: 'row', gap: u(6) }}>
          {tiles.map((tile, index) => (
            <View
              key={index}
              style={{ width: tileWidth, height: u(74), borderRadius: u(10), backgroundColor: '#2E2C35', alignItems: 'center', justifyContent: 'center' }}
            >
              <Line style={number(digitSize, '#F4EDE3')}>{tile}</Line>
              <View style={{ position: 'absolute', left: 0, right: 0, top: u(36), height: u(2), backgroundColor: '#1C1B22' }} />
            </View>
          ))}
        </View>
        <View>
          <Line style={{ fontFamily: fonts.sansSemibold, fontSize: u(14), lineHeight: u(18), color: '#F4EDE3' }}>{day.title}</Line>
          <Line style={{ fontFamily: fonts.sans, fontSize: u(11), lineHeight: u(14), color: '#9A96A0' }}>{day.dateLabel}</Line>
        </View>
      </View>
    </Frame>
  );
}

const STARS: readonly [x: number, y: number, r: number, opacity: number][] = [
  [18, 20, 1.2, 1], [44, 12, 0.9, 1], [70, 30, 1.4, 1], [96, 14, 1, 1], [104, 44, 0.8, 1], [30, 48, 0.9, 1],
  [160, 72, 1.1, 1], [130, 92, 0.8, 1], [152, 118, 1.3, 1], [120, 64, 0.7, 1], [84, 58, 0.9, 0.7], [56, 40, 0.7, 0.7],
];

/** Night sky: stars, a crescent moon and a pale number. */
export function NightArt({ day, size }: ArtProps) {
  const u = scaler(size);
  const night = '#141A2E';
  const moon = '#F5EFD2';
  return (
    <Frame size={size} background={night}>
      {STARS.map(([x, y, r, opacity]) => (
        <View
          key={`${x}-${y}`}
          style={{ position: 'absolute', left: u(x - r), top: u(y - r), width: u(r * 2), height: u(r * 2), borderRadius: u(r), backgroundColor: moon, opacity }}
        />
      ))}
      <View style={{ position: 'absolute', left: u(125), top: u(21), width: u(30), height: u(30), borderRadius: u(15), backgroundColor: moon }} />
      <View style={{ position: 'absolute', left: u(134), top: u(17), width: u(26), height: u(26), borderRadius: u(13), backgroundColor: night }} />
      <View style={{ position: 'absolute', left: u(16), right: u(16), bottom: u(14), gap: u(2) }}>
        <Line style={number(u(74) * valueScale(day.value), moon)}>{day.value}</Line>
        <Line style={{ fontFamily: fonts.sans, fontSize: u(12), lineHeight: u(16), color: '#B5D0E1' }}>{day.unit}</Line>
        <Line style={{ fontFamily: fonts.sansSemibold, fontSize: u(13), lineHeight: u(17), color: '#F4EDE3' }}>{day.title}</Line>
      </View>
    </Frame>
  );
}

const FLAGS = ['#C2452D', '#F2C230', '#2C6FB8', '#1D7D5C', '#6A4BC4', '#BD3D6B'] as const;
const FLAG_X = [20, 48, 76, 100, 128, 156] as const;

/** Bunting: a string of flags over the number. */
export function BuntingArt({ day, size }: ArtProps) {
  const u = scaler(size);
  // The string dips from 12 at the edges to 28 in the middle.
  const stringY = (x: number) => 12 + 16 * (1 - Math.abs(x - 88) / 88);
  return (
    <Frame size={size} background="#FFFDFA">
      <View style={[styles.string, { left: u(-1), top: u(19.2), width: u(90), height: u(1.5), transform: [{ rotate: '10.3deg' }] }]} />
      <View style={[styles.string, { left: u(87), top: u(19.2), width: u(90), height: u(1.5), transform: [{ rotate: '-10.3deg' }] }]} />
      {FLAGS.map((colour, index) => (
        <View
          key={colour}
          style={{
            position: 'absolute',
            left: u(FLAG_X[index] - 10),
            top: u(stringY(FLAG_X[index])),
            width: 0,
            height: 0,
            borderLeftWidth: u(10),
            borderRightWidth: u(10),
            borderTopWidth: u(22),
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderTopColor: colour,
          }}
        />
      ))}
      <View style={{ position: 'absolute', left: u(10), right: u(10), top: u(52), bottom: u(12), alignItems: 'center', justifyContent: 'center', gap: u(2) }}>
        <Line style={number(u(66) * valueScale(day.value), '#1C1B22')}>{day.value}</Line>
        <Line style={{ fontFamily: fonts.sans, fontSize: u(11), lineHeight: u(15), color: '#5F5C66' }}>{day.unit}</Line>
        <Line style={{ fontFamily: fonts.sansSemibold, fontSize: u(13), lineHeight: u(17), color: '#1C1B22', marginTop: u(2) }}>{day.title}</Line>
      </View>
    </Frame>
  );
}

/** Polaroid: the day's cover photo, or a drawn landscape, with a handwritten line. */
export function PolaroidArt({ day, size }: ArtProps) {
  const u = scaler(size);
  return (
    <Frame size={size} background="#E3DED5">
      <View
        style={{
          position: 'absolute',
          left: u(20),
          top: u(12),
          width: u(136),
          height: u(150),
          paddingTop: u(8),
          paddingHorizontal: u(8),
          borderRadius: u(3),
          backgroundColor: '#FFFFFF',
          boxShadow: `0px ${u(8)}px ${u(16)}px -${u(6)}px rgba(0, 0, 0, 0.3)`,
          transform: [{ rotate: '-5deg' }],
        }}
      >
        <View style={{ width: u(120), height: u(96), overflow: 'hidden', backgroundColor: '#CFE2EE' }}>
          {day.coverUri ? (
            <Image source={{ uri: day.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
          ) : (
            <>
              <View style={{ position: 'absolute', left: u(82), top: u(14), width: u(20), height: u(20), borderRadius: u(10), backgroundColor: '#F2C230' }} />
              <View style={[styles.peak, { left: u(-6), top: u(30), borderLeftWidth: u(36), borderRightWidth: u(36), borderBottomWidth: u(66) }]} />
              <View style={[styles.peak, { left: u(26), top: u(22), borderLeftWidth: u(48), borderRightWidth: u(48), borderBottomWidth: u(74) }]} />
              <View style={{ position: 'absolute', left: u(-20), right: u(-20), top: u(74), height: u(60), borderRadius: u(60), backgroundColor: '#2C5A45' }} />
            </>
          )}
        </View>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={[styles.text, { fontFamily: fonts.serifItalic, fontSize: u(18), lineHeight: u(44), textAlign: 'center', color: '#1C1B22' }]}
        >
          {polaroidCaption(day)}
        </Text>
      </View>
    </Frame>
  );
}

/** Diagonal butter stripes, as hard stops in one gradient. */
const STRIPES = (() => {
  const count = 18;
  const step = 100 / count;
  const stops = Array.from({ length: count }, (_, index) => {
    const colour = index % 2 === 0 ? '#F2C230' : '#FFF1B8';
    return `${colour} ${(index * step).toFixed(2)}%, ${colour} ${((index + 1) * step).toFixed(2)}%`;
  });
  return `linear-gradient(135deg, ${stops.join(', ')})`;
})();

/** Stripes: an ink card on butter stripes. */
export function StripesArt({ day, size }: ArtProps) {
  const u = scaler(size);
  return (
    <Frame size={size} background="#F2C230">
      <View style={[StyleSheet.absoluteFill, { backgroundImage: STRIPES }]} />
      <View
        style={{
          position: 'absolute',
          left: u(20),
          right: u(20),
          top: u(24),
          bottom: u(24),
          borderRadius: u(18),
          backgroundColor: '#1C1B22',
          alignItems: 'center',
          justifyContent: 'center',
          gap: u(2),
          paddingHorizontal: u(10),
        }}
      >
        <Line style={number(u(60) * valueScale(day.value), '#F2C230')}>{day.value}</Line>
        <Line style={{ fontFamily: fonts.sans, fontSize: u(11), lineHeight: u(15), color: '#B3A89C' }}>{day.unit}</Line>
        <Line style={{ fontFamily: fonts.sansSemibold, fontSize: u(12), lineHeight: u(16), color: '#F4EDE3', marginTop: u(3) }}>{day.title}</Line>
      </View>
    </Frame>
  );
}

const styles = StyleSheet.create({
  text: {
    overflow: 'visible',
    includeFontPadding: false,
  },
  string: {
    position: 'absolute',
    backgroundColor: '#5A544C',
  },
  peak: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#3A6888',
  },
});
