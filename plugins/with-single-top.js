// Starts MainActivity as "singleTop" instead of Expo's default "singleTask".
//
// With singleTask, coming back to the app from the launcher while Google Play's purchase
// screen is open (say, to approve the payment in a banking app) closes that screen, and the
// purchase is cancelled. RevenueCat asks for "standard" or "singleTop":
// https://www.revenuecat.com/docs/getting-started/installation/reactnative ("Set your Activity's launchMode")
//
// Links still reach the running app: a widget tap asks for the existing MainActivity
// (FLAG_ACTIVITY_CLEAR_TOP | FLAG_ACTIVITY_SINGLE_TOP in modules/days-widgets), and
// singleTop hands a link to the activity on top through onNewIntent, as before.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

module.exports = function withSingleTop(config) {
  return withAndroidManifest(config, (config) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(config.modResults);
    activity.$['android:launchMode'] = 'singleTop';
    return config;
  });
};
