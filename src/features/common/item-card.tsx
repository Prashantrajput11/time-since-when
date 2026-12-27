import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type AccessibilityActionEvent,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import { AppText } from '@/components/app-text';
import { FilledHeart } from '@/components/filled-heart';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { PressableScale } from '@/components/pressable-scale';
import { ProgressBar } from '@/components/progress-bar';
import type { IconName } from '@/domain/models';
import { radii, spacing, typography, useTheme, type ColorTokens } from '@/theme';

import { fitCounterSize } from './counter-fit';
import { useRollingCount } from './counter-motion';

/** A card button that screen readers also get as a named action on the card. */
export interface CardAction {
  name: string;
  label: string;
  onAction: () => void;
}

interface CardHandlers {
  isFavourite: boolean;
  /** Leave out the handlers for a non-interactive card (e.g. examples). */
  onPress?: () => void;
  /** A screen-reader action only: on screen, favourite is in the ⋮ menu. */
  onToggleFavourite?: () => void;
  /** The ⋮ button, and a long press on the page. */
  onMore?: () => void;
  /** Besides favourite and more, e.g. Log. */
  extraActions?: readonly CardAction[];
}

const favouriteLabel = (isFavourite: boolean) => (isFavourite ? 'Remove from favourites' : 'Add to favourites');

/** The card's own label and its actions, for screen readers. */
export function cardAccessibility(label: string, handlers: CardHandlers) {
  const actions: CardAction[] = [
    ...(handlers.extraActions ?? []),
    ...(handlers.onToggleFavourite
      ? [{ name: 'favourite', label: favouriteLabel(handlers.isFavourite), onAction: handlers.onToggleFavourite }]
      : []),
    ...(handlers.onMore ? [{ name: 'more', label: 'More options', onAction: handlers.onMore }] : []),
  ];
  return {
    accessibilityRole: handlers.onPress ? ('button' as const) : undefined,
    accessibilityLabel: `${label}${handlers.isFavourite ? ', favourite' : ''}`,
    accessibilityActions: actions.map(({ name, label: actionLabel }) => ({ name, label: actionLabel })),
    onAccessibilityAction: (event: AccessibilityActionEvent) =>
      actions.find((action) => action.name === event.nativeEvent.actionName)?.onAction(),
  };
}

/** The colours of a page's strip: the item's colour, or the danger colour when overdue. */
export interface PageColours {
  strip: string;
  onStrip: string;
}

/** The surface, border and shadow every page shares. */
export function pageSurface(colors: ColorTokens) {
  return { backgroundColor: colors.surface, borderColor: colors.border, boxShadow: colors.cardShadow };
}

/** The two binder rings on top of a page, like on the app icon. Purely decorative. */
export function PageRings({ big }: { big?: boolean }) {
  const { colors } = useTheme();
  const ring = [big ? styles.ringBig : styles.ring, { backgroundColor: colors.inverse }];
  return (
    <>
      <View pointerEvents="none" style={[ring, styles.ringLeft]} />
      <View pointerEvents="none" style={[ring, styles.ringRight]} />
    </>
  );
}

/** How far the rings stand above a page: the space to leave over it. */
export const PAGE_RING_OVERHANG = 7;
export const BIG_PAGE_RING_OVERHANG = 11;

/** The coloured band at the top of a page, with an icon and a date or label. */
export function PageStrip({ colours, icon, label, big }: { colours: PageColours; icon?: IconName; label?: string; big?: boolean }) {
  return (
    <View style={[styles.strip, big && styles.stripBig, { backgroundColor: colours.strip }]}>
      {icon ? <Icon name={icon} color={colours.onStrip} size={big ? 18 : 15} /> : null}
      {label ? (
        <AppText variant="stripLabel" numberOfLines={1} style={[styles.stripLabel, { color: colours.onStrip }]}>
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

/** A cover photo filling its parent, under a fade that keeps white text readable. */
export function PagePhoto({ uri, side }: { uri: string; side?: boolean }) {
  const { colors } = useTheme();
  return (
    <>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
      <View style={[StyleSheet.absoluteFill, { backgroundImage: side ? colors.photoScrimSide : colors.photoScrim }]} />
    </>
  );
}

const CORNER = 34;

/** ⋮, which a long press on the page also opens. Hidden from screen readers, which get it as a card action. */
function MoreButton({ onMore, onPhoto }: { onMore: () => void; onPhoto: boolean }) {
  const { colors } = useTheme();
  return (
    <IconButton icon="more_vert" label="More options" size={CORNER} color={onPhoto ? colors.onPhoto : colors.textSecondary} onPress={onMore} />
  );
}

/** The text colours on a page, or on its photo. */
function usePageInk(onPhoto: boolean, faded?: boolean) {
  const { colors } = useTheme();
  const shadow = onPhoto ? { textShadowColor: colors.photoTextShadow, textShadowRadius: 10, textShadowOffset: { width: 0, height: 1 } } : null;
  return {
    number: [{ color: onPhoto ? colors.onPhoto : faded ? colors.textSecondary : colors.text }, shadow],
    text: [{ color: onPhoto ? colors.onPhoto : colors.text }, shadow],
    secondary: [{ color: onPhoto ? colors.onPhoto : colors.textSecondary }, shadow],
  };
}

/** A counter in the numbers font, shrunk to fit `width` when it's long. */
export function PageCounter({
  value,
  variant,
  width,
  style,
}: {
  value: string;
  variant: 'counterHero' | 'counter' | 'counterMedium' | 'counterSmall';
  width: number;
  style?: StyleProp<TextStyle>;
}) {
  const { fontScale } = useWindowDimensions();
  const { style: base, maxFontSizeMultiplier } = typography[variant];
  const max = base.fontSize ?? 64;
  // Sized for the final number, so it doesn't jump while it rolls.
  const size = fitCounterSize(value, max, width, Math.min(fontScale, maxFontSizeMultiplier ?? fontScale));
  const shown = useRollingCount(value);
  return (
    <AppText variant={variant} numberOfLines={1} style={[{ fontSize: size, lineHeight: size }, style]}>
      {shown}
    </AppText>
  );
}

/** The title, with a small solid heart before it when it's a favourite. */
function PageTitle({
  title,
  isFavourite,
  variant,
  centred,
  style,
  heartColour,
}: {
  title: string;
  isFavourite: boolean;
  variant: 'bodyStrong' | 'heading';
  centred?: boolean;
  style: StyleProp<TextStyle>;
  heartColour: string;
}) {
  return (
    <View style={[styles.titleRow, centred && styles.titleRowCentred]}>
      {isFavourite ? (
        <View style={variant === 'heading' ? styles.heartBig : styles.heart}>
          <FilledHeart size={variant === 'heading' ? 16 : 13} color={heartColour} />
        </View>
      ) : null}
      <AppText variant={variant} numberOfLines={2} style={[styles.titleText, centred && styles.centred, style]}>
        {title}
      </AppText>
    </View>
  );
}

interface PageCardProps extends CardHandlers {
  colours: PageColours;
  icon: IconName;
  /** On the strip: 'Fri, 22 Jan', 'Since 14 Feb 2021', 'Due in 2 days'. */
  stripLabel: string;
  value: string;
  unit: string;
  title: string;
  /** Under the title: the category, how often it repeats. */
  caption?: string | null;
  /** The number in grey: a countdown that's done, an activity never logged. */
  faded?: boolean;
  /** Fills the page under the strip, with the text in white on it. */
  photoUri?: string | null;
  /** What a screen reader says for the whole page. */
  accessibilityLabel: string;
  /** At the bottom: Log, Done, a target bar. */
  footer?: ReactNode;
  /** The page's width: long numbers shrink to fit it. */
  width: number;
}

/** One item on Home: a little calendar page with its colour strip and a big number. */
export function PageCard({
  colours,
  icon,
  stripLabel,
  value,
  unit,
  title,
  caption,
  faded,
  photoUri,
  accessibilityLabel,
  footer,
  width,
  ...handlers
}: PageCardProps) {
  const { colors, accent } = useTheme();
  const onPhoto = Boolean(photoUri);
  const ink = usePageInk(onPhoto, faded);
  return (
    <View style={[styles.wrap, { width }]}>
      <PressableScale
        {...cardAccessibility(accessibilityLabel, handlers)}
        disabled={!handlers.onPress}
        onPress={handlers.onPress}
        onLongPress={handlers.onMore}
        android_ripple={{ color: colors.ripple }}
        style={[styles.page, pageSurface(colors)]}
      >
        <PageStrip colours={colours} icon={icon} label={stripLabel} />
        <View style={styles.body}>
          {photoUri ? <PagePhoto uri={photoUri} /> : null}
          {/* ⋮ sits in a corner, so the centred number keeps clear of both corners. */}
          <PageCounter value={value} variant="counterMedium" width={width - 2 * (CORNER + spacing.xs)} style={ink.number} />
          {unit ? (
            <AppText variant="label" numberOfLines={1} style={ink.secondary}>
              {unit}
            </AppText>
          ) : null}
          <PageTitle
            title={title}
            isFavourite={handlers.isFavourite}
            variant="bodyStrong"
            centred
            style={ink.text}
            heartColour={onPhoto ? colors.onPhoto : accent.strong}
          />
          {caption ? (
            <AppText variant="caption" numberOfLines={1} style={[styles.centred, ink.secondary]}>
              {caption}
            </AppText>
          ) : null}
          {footer}
          {handlers.onMore ? (
            <View importantForAccessibility="no-hide-descendants" style={styles.corner}>
              <MoreButton onMore={handlers.onMore} onPhoto={onPhoto} />
            </View>
          ) : null}
        </View>
      </PressableScale>
      <PageRings />
    </View>
  );
}

interface WidePageCardProps extends CardHandlers {
  colours: PageColours;
  icon: IconName;
  /** On the strip: 'Next up · Fri, 1 Jan'. */
  stripLabel: string;
  value: string;
  /** Under the title: 'days left · every month'. */
  unit: string;
  title: string;
  photoUri?: string | null;
  accessibilityLabel: string;
  /** How much of the wait is behind, 0 to 1, or null for no bar. */
  progress: number | null;
  width: number;
}

/** The headline countdown at the top of Home: a wide page, number on the left. */
export function WidePageCard({
  colours,
  icon,
  stripLabel,
  value,
  unit,
  title,
  photoUri,
  accessibilityLabel,
  progress,
  width,
  ...handlers
}: WidePageCardProps) {
  const { colors, accent } = useTheme();
  const onPhoto = Boolean(photoUri);
  const ink = usePageInk(onPhoto);
  return (
    <View style={[styles.wrap, { width }]}>
      <PressableScale
        {...cardAccessibility(accessibilityLabel, handlers)}
        disabled={!handlers.onPress}
        onPress={handlers.onPress}
        onLongPress={handlers.onMore}
        android_ripple={{ color: colors.ripple }}
        style={[styles.page, pageSurface(colors)]}
      >
        <PageStrip colours={colours} icon={icon} label={stripLabel} />
        <View style={[styles.wideBody, onPhoto && styles.wideBodyPhoto]}>
          {photoUri ? <PagePhoto uri={photoUri} side /> : null}
          <PageCounter value={value} variant="counter" width={width * 0.42} style={ink.number} />
          <View style={styles.wideText}>
            <View style={styles.wideTitleRow}>
              <View style={styles.wideTitle}>
                <PageTitle
                  title={title}
                  isFavourite={handlers.isFavourite}
                  variant="heading"
                  style={ink.text}
                  heartColour={onPhoto ? colors.onPhoto : accent.strong}
                />
              </View>
              {handlers.onMore ? (
                <View importantForAccessibility="no-hide-descendants" style={styles.wideActions}>
                  <MoreButton onMore={handlers.onMore} onPhoto={onPhoto} />
                </View>
              ) : null}
            </View>
            {unit ? (
              <AppText variant="label" style={ink.secondary}>
                {unit}
              </AppText>
            ) : null}
            {progress !== null ? (
              <View style={styles.wideProgress}>
                <ProgressBar
                  value={progress}
                  height={4}
                  color={onPhoto ? colors.onPhoto : colours.strip}
                  trackColor={onPhoto ? colors.photoTrack : colors.surfaceMuted}
                />
                <AppText variant="caption" style={ink.secondary}>
                  {`${Math.round(progress * 100)}% of the wait is behind you`}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>
      <PageRings />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexGrow: 1,
    paddingTop: PAGE_RING_OVERHANG,
  },
  page: {
    flex: 1,
    borderRadius: radii.page,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  ring: {
    position: 'absolute',
    top: 0,
    width: 5,
    height: 16,
    borderRadius: 3,
  },
  ringBig: {
    position: 'absolute',
    top: 0,
    width: 7,
    height: 24,
    borderRadius: 4,
  },
  ringLeft: {
    left: '27%',
  },
  ringRight: {
    right: '27%',
  },
  strip: {
    minHeight: 36,
    paddingTop: 10,
    paddingBottom: 6,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  stripBig: {
    minHeight: 54,
    paddingTop: 16,
    paddingBottom: 10,
    gap: spacing.sm,
  },
  stripLabel: {
    flexShrink: 1,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: spacing.xs,
  },
  titleRowCentred: {
    justifyContent: 'center',
    alignSelf: 'stretch',
  },
  titleText: {
    flexShrink: 1,
  },
  heart: {
    paddingTop: 4,
  },
  heartBig: {
    paddingTop: 7,
  },
  centred: {
    textAlign: 'center',
  },
  corner: {
    position: 'absolute',
    top: 2,
    right: 2,
  },
  wideBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    paddingLeft: spacing.lg + 2,
    paddingRight: spacing.sm,
  },
  wideBodyPhoto: {
    minHeight: 150,
  },
  wideText: {
    flex: 1,
    gap: spacing.xs,
  },
  wideTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  wideTitle: {
    flex: 1,
    paddingTop: 2,
    marginTop: -spacing.xs,
  },
  wideActions: {
    flexDirection: 'row',
    marginTop: -2,
  },
  wideProgress: {
    gap: 6,
    marginTop: spacing.sm,
    paddingRight: spacing.sm,
  },
});
