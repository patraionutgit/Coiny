import { TestIds } from 'react-native-google-mobile-ads';

/**
 * The one switch for real ads.
 * - `false`: closed testing. Release builds show only Google's test ads, so testers never bring
 *   real ad traffic.
 * - `true`: only for the public launch (steps in `docs/PLAY_STORE.md` §8).
 */
export const REAL_ADS: boolean = false;

/**
 * AdMob ad units. The matching app id is `androidAppId` in `app.json`; it is always the real one,
 * because the consent form depends on it. Development builds use the test units in any case.
 */
export const BANNER_UNIT_ID =
  REAL_ADS && !__DEV__ ? 'ca-app-pub-3201625332522977/7708601910' : TestIds.BANNER;
export const INTERSTITIAL_UNIT_ID =
  REAL_ADS && !__DEV__ ? 'ca-app-pub-3201625332522977/3661545690' : TestIds.INTERSTITIAL;
