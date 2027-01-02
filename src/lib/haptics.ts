import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const ignore = () => {};

/**
 * Small vibrations. On Android they go through the view's own haptic feedback,
 * which follows the phone's touch-feedback setting and needs no permission.
 * Nothing happens on the web.
 */
export const haptics = {
  /** A light tick: favouriting, a long press. */
  tap() {
    if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click).catch(ignore);
    else if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(ignore);
  },
  /** Something worked: a log, a milestone day. */
  success() {
    if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(ignore);
    else if (Platform.OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(ignore);
  },
  /** The faintest click, as a wheel passes each number. */
  tick() {
    if (Platform.OS === 'android') Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick).catch(ignore);
    else if (Platform.OS === 'ios') Haptics.selectionAsync().catch(ignore);
  },
};
