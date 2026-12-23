import { TestIds } from 'react-native-google-mobile-ads';

/**
 * AdMob ad units ("ca-app-pub-…/…"). While a unit is null, Google's test unit is used: it always
 * shows a "Test Ad" and earns nothing. The matching app id is `androidAppId` in `app.json`.
 */
const AD_UNITS: { banner: string | null; interstitial: string | null } = {
  banner: null,
  interstitial: null,
};

export const BANNER_UNIT_ID = AD_UNITS.banner ?? TestIds.BANNER;
export const INTERSTITIAL_UNIT_ID = AD_UNITS.interstitial ?? TestIds.INTERSTITIAL;
