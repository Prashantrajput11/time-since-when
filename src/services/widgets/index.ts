import { requireOptionalNativeModule } from 'expo';

import type { WidgetSnapshot } from '@/features/widgets/widget-snapshot';

/*
 * The home-screen widgets: modules/days-widgets (Android only, Jetpack Glance).
 * On iOS and the web preview the native side is missing and every call here does nothing.
 */

/** The three widgets. The ids date from when they were sizes: small is the poster, medium the journey bar, large the Coming up list. */
export type WidgetSize = 'small' | 'medium' | 'large';
export type PlacedWidgets = Record<WidgetSize, number>;

interface DaysWidgetsModule {
  setSnapshot(json: string): Promise<void>;
  getPlacedWidgets(): PlacedWidgets;
  canPinWidgets(): boolean;
  pinWidget(size: WidgetSize): Promise<boolean>;
  openStudio(size: WidgetSize, itemKey: string | null): boolean;
}

const native = requireOptionalNativeModule<DaysWidgetsModule>('DaysWidgets');

/** True in an Android build that includes the widgets. */
export const widgetsSupported = native !== null;

let lastSent: string | null = null;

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
}

/** How many of each size are on the home screen; null where widgets aren't supported. */
export function getPlacedWidgets(): PlacedWidgets | null {
  return native ? native.getPlacedWidgets() : null;
}

/** Whether the app can offer "Add to home screen" (it depends on the phone's launcher). */
export function canPinWidgets(): boolean {
  return native ? native.canPinWidgets() : false;
}

/** Asks the home screen to add a widget. Resolves true if its prompt showed. */
export async function pinWidget(size: WidgetSize): Promise<boolean> {
  return native ? native.pinWidget(size) : false;
}

/**
 * Opens the widget studio to design a new widget, which ends by asking the home screen
 * to add it. [itemKey] ('event:<id>' or 'activity:<id>') picks what it shows.
 */
export function openWidgetStudio(size: WidgetSize, itemKey?: string): boolean {
  return native ? native.openStudio(size, itemKey ?? null) : false;
}
