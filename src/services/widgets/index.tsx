import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { useSyncExternalStore, type ComponentType } from 'react';
import type { ViewProps } from 'react-native';

import type { WidgetSnapshot } from '@/features/widgets/widget-snapshot';
import type { WidgetStyleId } from '@/features/widgets/widget-styles';

/*
 * The home-screen widgets: modules/days-widgets (Android only, Jetpack Glance).
 * On iOS and the web preview the native side is missing and every call here does nothing.
 */

export type WidgetSize = 'small' | 'medium' | 'large';
export type PlacedWidgets = Record<WidgetSize, number>;

/** One widget's settings, as its set-up screen keeps them (WidgetConfig in WidgetModel.kt). */
export interface WidgetSetup {
  /** Item keys in order; empty for Home's order. */
  keys: string[];
  theme: 'system' | 'light' | 'dark';
  background: 'paper' | 'colour' | 'clear';
  layout: 'detailed' | 'compact';
  style: WidgetStyleId;
}

interface DaysWidgetsModule {
  setSnapshot(json: string): Promise<void>;
  getPlacedWidgets(): PlacedWidgets;
  canPinWidgets(): boolean;
  pinWidget(size: WidgetSize, setup: string | null): Promise<boolean>;
}

const native = requireOptionalNativeModule<DaysWidgetsModule>('DaysWidgets');

/** True in an Android build that includes the widgets. */
export const widgetsSupported = native !== null;

interface NativePreviewProps extends ViewProps {
  size: WidgetSize;
  /** A WidgetSetup as JSON. */
  config: string;
}

const NativePreview: ComponentType<NativePreviewProps> | null = native ? requireNativeView<NativePreviewProps>('DaysWidgets') : null;

/** Counts the snapshots handed over, so previews redraw with each (a day just saved, a new accent). */
let revision = 0;
const revisionListeners = new Set<() => void>();
const subscribeToRevision = (listener: () => void) => {
  revisionListeners.add(listener);
  return () => {
    revisionListeners.delete(listener);
  };
};
const currentRevision = () => revision;

/**
 * A widget as the home screen will show it, drawn by the widgets' own code at its
 * real size (give it one, e.g. 150 × 150 for small) with the stored days, or examples
 * when there are none. A picture: it takes no taps. Null where widgets aren't supported.
 */
export const WidgetPreview: ComponentType<ViewProps & { size: WidgetSize; setup: WidgetSetup }> | null = NativePreview
  ? function WidgetPreview({ setup, ...props }) {
      const Preview = NativePreview;
      const drawn = useSyncExternalStore(subscribeToRevision, currentRevision);
      // The native side ignores `revision`; a new value is a new prop, so it draws again.
      return <Preview {...props} config={JSON.stringify({ ...setup, revision: drawn })} />;
    }
  : null;

let lastSent: string | null = null;
let sentKeys = new Set<string>();
let sentKeyList: readonly string[] = [];

/** Hands the widgets what they show, and redraws them. Skips a snapshot identical to the last one sent. */
export async function setWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  if (!native) return;
  const json = JSON.stringify(snapshot);
  if (json === lastSent) return;
  lastSent = json;
  try {
    await native.setSnapshot(json);
  } catch (error) {
    lastSent = null;
    throw error;
  }
  sentKeyList = snapshot.items.map((item) => item.key);
  sentKeys = new Set(sentKeyList);
  revision += 1;
  for (const listener of revisionListeners) listener();
}

/** Whether the widgets already have this item ('event:<id>'), so a preview of it shows it and not examples. */
export function useWidgetsHave(key: string | null): boolean {
  return useSyncExternalStore(subscribeToRevision, () => key !== null && sentKeys.has(key));
}

/** The items the widgets have, in their order: empty until the first snapshot, or with no days yet. */
export function useWidgetKeys(): readonly string[] {
  return useSyncExternalStore(subscribeToRevision, () => sentKeyList);
}

/** How many of each size are on the home screen; null where widgets aren't supported. */
export function getPlacedWidgets(): PlacedWidgets | null {
  return native ? native.getPlacedWidgets() : null;
}

/** Whether the app can offer "Add to home screen" (it depends on the phone's launcher). */
export function canPinWidgets(): boolean {
  return native ? native.canPinWidgets() : false;
}

/**
 * Asks the home screen to add a widget, set up as `setup` if given (the widget's own
 * set-up screen, if the home screen opens it, starts from it). Resolves true if its prompt showed.
 */
export async function pinWidget(size: WidgetSize, setup?: WidgetSetup): Promise<boolean> {
  return native ? native.pinWidget(size, setup ? JSON.stringify(setup) : null) : false;
}
