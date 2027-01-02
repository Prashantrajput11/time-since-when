import { openBrowserAsync } from 'expo-web-browser';
import { Alert } from 'react-native';

export const PRIVACY_POLICY_URL = 'https://prashantrajput11.github.io/days-tracker-privacy/';
/** Google Play's terms, which cover buying Pro. */
export const PLAY_TERMS_URL = 'https://play.google.com/about/play-terms/';
/** Where Google Play lists the account's subscriptions, to cancel or change them. */
export const PLAY_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

/** Opens a web page in an in-app browser tab. */
export const openPage = (url: string) => void openBrowserAsync(url).catch(() => Alert.alert('Couldn’t open the page', url));
