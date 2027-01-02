import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef } from 'react';
import { Share, StyleSheet, Text, View, type TextProps, type TextStyle } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ActionSheet } from '@/components/action-sheet';
import { Icon } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import type { Category, DayEvent } from '@/domain/models';
import { fitCounterSize } from '@/features/common/counter-fit';
import { BIG_PAGE_RING_OVERHANG, PageRings, PageStrip, pageSurface } from '@/features/common/item-card';
import { resolveLook } from '@/features/common/look';
import { useToday } from '@/hooks/use-today';
import { mixColours, radii, spacing, typography, useTheme, type TextVariant } from '@/theme';

import { describeEvent, longDateLine, shareText, waitProgress, type EventView } from './event-view';

/** The card's size on screen, in points. Saved at 3x: 1080 by 1350, the 4:5 that chats and feeds show whole. */
const CARD_WIDTH = 360;
const CARD_HEIGHT = 450;
const SCALE = 3;
const PAGE_PADDING = 28;
const PAGE_WIDTH = CARD_WIDTH - 2 * PAGE_PADDING;
const BODY_PADDING = spacing.xl;
/** Around the words on a photo. */
const POSTER_PADDING = 24;
const POSTER_TEXT_WIDTH = CARD_WIDTH - 2 * POSTER_PADDING;

/** Text in a fixed size, whatever the phone's text size: the card is a picture of fixed size. */
function CardText({ variant, style, ...props }: TextProps & { variant: TextVariant }) {
  return <Text allowFontScaling={false} {...props} style={[typography[variant].style, style]} />;
}

/** Calls `onReady` once every part has said it's done: laid out, and each picture loaded or failed. */
function useReady(parts: string[], onReady: () => void) {
  const waiting = useRef(new Set(parts));
  return (part: string) => {
    if (waiting.current.delete(part) && waiting.current.size === 0) onReady();
  };
}

interface ShareCardProps {
  view: EventView;
  category?: Category;
  onReady: () => void;
}

/** One countdown or since day as a picture to share: its photo as a poster, or its calendar page. */
function ShareCard(props: ShareCardProps) {
  const uri = props.view.event.coverImageUri;
  return uri ? <PosterCard {...props} uri={uri} /> : <PageShareCard {...props} />;
}

/** The app's icon and name, the small print on every card. */
function Brand({ color, onDone, shadow }: { color: string; onDone: () => void; shadow?: TextStyle }) {
  return (
    <View style={styles.brand}>
      <Image source={require('@/assets/images/icon.png')} style={styles.brandIcon} onLoad={onDone} onError={onDone} />
      <CardText variant="label" style={[{ color }, shadow]}>
        Day Counter
      </CardText>
    </View>
  );
}

/**
 * The photo across the top, nearly whole (cover photos are 4:3, so a poster
 * that filled the picture would cut a third of it off the sides). It fades
 * into a deep shade of the item's colour, where the name, the count and the
 * date sit, clear of faces. The label at the top has the item's colour, like
 * its page's strip.
 */
function PosterCard({ view, category, onReady, uri }: ShareCardProps & { uri: string }) {
  const { colors, palette } = useTheme();
  const today = useToday();
  const { event } = view;
  const look = resolveLook(event, event.type, category);
  const swatch = palette[look.colour];
  const progress = waitProgress(view, today);
  const kicker = category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
  const isNumber = /^[\d.,\s\u00a0\u202f]+$/.test(view.value);
  // The unit sits after the number, about 13 points a letter.
  const unitWidth = view.unit ? view.unit.length * 13 + spacing.sm : 0;
  const counterSize = fitCounterSize(view.value, isNumber ? 104 : 76, POSTER_TEXT_WIDTH - unitWidth);
  const shadow = { textShadowColor: colors.photoTextShadow, textShadowRadius: 12, textShadowOffset: { width: 0, height: 1 } };
  const done = useReady(['layout', 'icon', 'cover'], onReady);
  const base = mixColours(colors.photoPosterBase, swatch.strip, 0.16);
  // Darker at the very top for the label, clear over the middle, then into `base`, with no edge.
  const fade = `linear-gradient(180deg, rgba(0, 0, 0, 0.32) 0%, rgba(0, 0, 0, 0) 22%, ${base}00 40%, ${base}B3 72%, ${base} 100%)`;

  return (
    <View collapsable={false} onLayout={() => done('layout')} style={[styles.card, { backgroundColor: base }]}>
      <View style={styles.posterPhoto}>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          // Faces are nearer the top of most photos: keep more of it when one is cut.
          contentPosition={{ top: '30%', left: '50%' }}
          onLoad={() => done('cover')}
          onError={() => done('cover')}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundImage: fade }]} />
      </View>
      <View style={styles.posterTop}>
        <View style={[styles.kicker, { backgroundColor: swatch.strip }]}>
          <Icon name={look.icon} color={swatch.onStrip} size={15} />
          <CardText variant="stripLabel" numberOfLines={1} style={[styles.kickerLabel, { color: swatch.onStrip }]}>
            {kicker}
          </CardText>
        </View>
        <Brand color={colors.onPhoto} shadow={shadow} onDone={() => done('icon')} />
      </View>
      <View style={styles.posterBottom}>
        <CardText variant="heading" numberOfLines={2} style={[styles.posterTitle, { color: colors.onPhoto }, shadow]}>
          {event.title}
        </CardText>
        <View style={styles.countRow}>
          <CardText
            variant="counterHero"
            numberOfLines={1}
            style={[styles.counter, { fontSize: counterSize, lineHeight: counterSize, color: colors.onPhoto }, shadow]}
          >
            {view.value}
          </CardText>
          {view.unit ? (
            <CardText variant="heading" numberOfLines={1} style={[{ color: colors.onPhoto }, shadow]}>
              {view.unit}
            </CardText>
          ) : null}
        </View>
        <CardText variant="bodyStrong" numberOfLines={1} style={[{ color: colors.onPhoto }, shadow]}>
          {longDateLine(view)}
          {view.isDone ? ' · Done' : ''}
        </CardText>
        {progress !== null ? (
          <View style={styles.posterProgress}>
            <ProgressBar value={progress} color={colors.onPhoto} trackColor={colors.photoTrack} height={5} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** With no photo: its calendar page on its colour, filling the picture, with the app's name under it. */
function PageShareCard({ view, category, onReady }: ShareCardProps) {
  const { colors, palette } = useTheme();
  const today = useToday();
  const { event } = view;
  const look = resolveLook(event, event.type, category);
  const swatch = palette[look.colour];
  const progress = waitProgress(view, today);
  const kicker = category ? `${view.typeLabel} · ${category.name}` : view.typeLabel;
  const isNumber = /^[\d.,\s\u00a0\u202f]+$/.test(view.value);
  // Leaves room for a name on two lines, so the page never runs off the picture.
  const counterSize = fitCounterSize(view.value, isNumber ? 120 : 80, PAGE_WIDTH - 2 * BODY_PADDING);
  const done = useReady(['layout', 'icon'], onReady);

  return (
    <View
      collapsable={false}
      onLayout={() => done('layout')}
      style={[
        styles.card,
        styles.pageCard,
        {
          backgroundColor: swatch.tint,
          backgroundImage: `linear-gradient(160deg, ${swatch.tint} 0%, ${colors.background} 100%)`,
        },
      ]}
    >
      <View style={styles.pageWrap}>
        <View style={[styles.page, pageSurface(colors)]}>
          <PageStrip big colours={swatch} icon={look.icon} label={kicker} />
          <View style={styles.body}>
            <CardText variant="heading" numberOfLines={2} style={[styles.centred, { color: colors.text }]}>
              {event.title}
            </CardText>
            <CardText
              variant="counterHero"
              numberOfLines={1}
              style={[
                styles.counter,
                styles.pageCounter,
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
      <Brand color={colors.textSecondary} onDone={() => done('icon')} />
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
        fileName: 'day-counter',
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
                    description: asking.view.event.coverImageUri
                      ? 'Its photo, with the count and the date'
                      : 'Its page, with the count and the date',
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
    overflow: 'hidden',
  },
  pageCard: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  pageWrap: {
    flex: 1,
    paddingTop: BIG_PAGE_RING_OVERHANG,
  },
  page: {
    flex: 1,
    borderRadius: radii.page + 4,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: BODY_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  centred: {
    textAlign: 'center',
  },
  counter: {
    overflow: 'visible',
  },
  pageCounter: {
    marginTop: spacing.md,
  },
  unit: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  progress: {
    alignSelf: 'stretch',
    marginTop: spacing.md,
  },
  /** 360 by 300: a 4:3 photo loses a tenth of its width, a twentieth each side. Its bottom is the fade. */
  posterPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
  },
  posterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: POSTER_PADDING - spacing.xs,
  },
  kicker: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 30,
    paddingHorizontal: spacing.md,
    borderRadius: radii.chip,
  },
  kickerLabel: {
    flexShrink: 1,
  },
  posterBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: POSTER_PADDING,
    paddingBottom: POSTER_PADDING,
  },
  posterTitle: {
    fontSize: 28,
    lineHeight: 33,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  posterProgress: {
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
