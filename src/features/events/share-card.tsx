import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef } from 'react';
import { Share, StyleSheet, Text, View, type TextProps } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ActionSheet } from '@/components/action-sheet';
import { ProgressBar } from '@/components/progress-bar';
import type { Category, DayEvent } from '@/domain/models';
import { fitCounterSize } from '@/features/common/counter-fit';
import { BIG_PAGE_RING_OVERHANG, PageRings, PageStrip, pageSurface } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { useToday } from '@/hooks/use-today';
import { radii, spacing, typography, useTheme, type TextVariant } from '@/theme';

import { describeEvent, longDateLine, shareText, waitProgress, type EventView } from './event-view';

/** The card's size on screen, in points. Saved at 3x: 1080 by 1350, the 4:5 that chats and feeds show whole. */
const CARD_WIDTH = 360;
const CARD_HEIGHT = 450;
const SCALE = 3;
const PAGE_PADDING = 28;
const PAGE_WIDTH = CARD_WIDTH - 2 * PAGE_PADDING;
const BODY_PADDING = spacing.xl;

/** Text in a fixed size, whatever the phone's text size: the card is a picture of fixed size. */
function CardText({ variant, style, ...props }: TextProps & { variant: TextVariant }) {
  return <Text allowFontScaling={false} {...props} style={[typography[variant].style, style]} />;
}

/** One countdown or since day as a picture to share: its calendar page on its colour, with the app's name under it. */
function ShareCard({ view, category, onReady }: { view: EventView; category?: Category; onReady: () => void }) {
  const { colors, palette } = useTheme();
  const today = useToday();
  const { event } = view;
  const look = resolveLook(event, event.type, category);
  const swatch = palette[look.colour];
  const progress = waitProgress(view, today);
  const kicker = category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
  const isNumber = /^[\d.,\s\u00a0\u202f]+$/.test(view.value);
  const counterMax = event.coverImageUri ? (isNumber ? 112 : 72) : isNumber ? 140 : 88;
  const counterSize = fitCounterSize(view.value, counterMax, PAGE_WIDTH - 2 * BODY_PADDING);

  // Ready once laid out and every picture has loaded (or failed), so the capture has them all.
  const waiting = useRef(new Set(event.coverImageUri ? ['layout', 'icon', 'cover'] : ['layout', 'icon']));
  const done = (part: string) => {
    if (waiting.current.delete(part) && waiting.current.size === 0) onReady();
  };

  return (
    <View
      collapsable={false}
      onLayout={() => done('layout')}
      style={[
        styles.card,
        {
          backgroundColor: swatch.tint,
          backgroundImage: `linear-gradient(160deg, ${swatch.tint} 0%, ${colors.background} 100%)`,
        },
      ]}
    >
      <View style={styles.pageWrap}>
        <View style={[styles.page, pageSurface(colors)]}>
          <PageStrip big colours={swatch} icon={look.icon} label={kicker} />
          {event.coverImageUri ? (
            <Image
              source={{ uri: event.coverImageUri }}
              style={styles.cover}
              contentFit="cover"
              onLoad={() => done('cover')}
              onError={() => done('cover')}
            />
          ) : null}
          <View style={styles.body}>
            <CardText variant="heading" numberOfLines={2} style={[styles.centred, { color: colors.text }]}>
              {event.title}
            </CardText>
            <CardText
              variant="counterHero"
              numberOfLines={1}
              style={[
                styles.counter,
                {
                  fontSize: counterSize,
                  lineHeight: counterSize,
                  color: view.isDone ? colors.textSecondary : colors.text,
                },
              ]}
            >
              {view.value}
            </CardText>
            {view.unit ? (
              <CardText variant="heading" style={[styles.unit, { color: colors.textSecondary }]}>
                {view.unit}
              </CardText>
            ) : null}
            <CardText variant="bodyStrong" numberOfLines={1} style={[styles.centred, { color: colors.textSecondary }]}>
              {longDateLine(view)}
              {view.isDone ? ' · Done' : ''}
            </CardText>
            {progress !== null ? (
              <View style={styles.progress}>
                <ProgressBar value={progress} color={swatch.strip} trackColor={colors.surfaceMuted} height={6} />
              </View>
            ) : null}
          </View>
        </View>
        <PageRings big />
      </View>
      <View style={styles.brand}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.brandIcon}
          onLoad={() => done('icon')}
          onError={() => done('icon')}
        />
        <CardText variant="label" style={{ color: colors.textSecondary }}>
          Days Tracker
        </CardText>
      </View>
    </View>
  );
}

/**
 * Sharing a countdown or since day: `share` asks whether to send a picture of
 * its page or a line of text. Render `sheet` once on the screen: it holds the
 * question, and the card, drawn off screen while it's saved. Falls back to
 * text when the picture can't be made.
 */
export function useEventShare() {
  const [asking, setAsking] = useState<ShareItem | null>(null);
  const [drawing, setDrawing] = useState<ShareItem | null>(null);
  const ref = useRef<ComponentRef<typeof View>>(null);
  const today = useToday();

  const shareAsText = (view: EventView) => {
    Share.share({ message: shareText(view) }).catch(() => {});
  };

  const capture = async () => {
    if (!drawing) return;
    const { view } = drawing;
    try {
      if (!ref.current || !(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
      const uri = await captureRef(ref, {
        format: 'png',
        result: 'tmpfile',
        width: CARD_WIDTH * SCALE,
        height: CARD_HEIGHT * SCALE,
        fileName: 'days-tracker',
      });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: shareText(view) });
    } catch (error) {
      console.warn('Could not share the card', error);
      shareAsText(view);
    } finally {
      setDrawing(null);
    }
  };

  return {
    share(event: DayEvent, category?: Category) {
      if (!drawing) setAsking({ view: describeEvent(event, today), category });
    },
    sheet: (
      <>
        <ActionSheet
          visible={asking !== null}
          title={asking ? `Share “${asking.view.event.title}”` : undefined}
          onClose={() => setAsking(null)}
          options={
            asking
              ? [
                  {
                    label: 'As a picture',
                    description: 'Its page, with the count and the date',
                    icon: 'image',
                    onPress: () => setDrawing(asking),
                  },
                  { label: 'As text', description: shareText(asking.view), icon: 'notes', onPress: () => shareAsText(asking.view) },
                ]
              : []
          }
        />
        {drawing ? (
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.offscreen}>
            <View ref={ref} collapsable={false}>
              <ShareCard view={drawing.view} category={drawing.category} onReady={() => void capture()} />
            </View>
          </View>
        ) : null}
      </>
    ),
  };
}

interface ShareItem {
  view: EventView;
  category?: Category;
}

const styles = StyleSheet.create({
  offscreen: {
    position: 'absolute',
    // Drawn, but past the left edge of the screen.
    left: -CARD_WIDTH * 4,
    top: 0,
  },
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    paddingHorizontal: PAGE_PADDING,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  pageWrap: {
    paddingTop: BIG_PAGE_RING_OVERHANG,
  },
  page: {
    borderRadius: radii.page + 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cover: {
    height: 96,
  },
  body: {
    alignItems: 'center',
    paddingHorizontal: BODY_PADDING,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  centred: {
    textAlign: 'center',
  },
  counter: {
    marginTop: spacing.md,
    overflow: 'visible',
  },
  unit: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  progress: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  brandIcon: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
});
