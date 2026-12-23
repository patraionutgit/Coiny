import { TestIds } from 'react-native-google-mobile-ads';

/**
 * AdMob ad units. The matching app id is `androidAppId` in `app.json`. Development builds use
 * Google's test units, so working on the app never counts as real ad traffic.
 */
export const BANNER_UNIT_ID = __DEV__ ? TestIds.BANNER : 'ca-app-pub-3201625332522977/7708601910';
export const INTERSTITIAL_UNIT_ID = __DEV__ ? TestIds.INTERSTITIAL : 'ca-app-pub-3201625332522977/3661545690';
