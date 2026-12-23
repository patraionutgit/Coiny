import { Platform } from 'react-native';
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  MaxAdContentRating,
  type AdsConsentInfo,
} from 'react-native-google-mobile-ads';

import { useAds } from './store';

let starting = false;

/**
 * Asks for the ad consent where the law requires it (Google's own form, shown until answered),
 * then starts the ads SDK. No ad is requested before that. Safe to call again: it does nothing
 * once the ads are ready, and retries after a failure (e.g. the first start was offline).
 */
export async function startAds(): Promise<void> {
  if (Platform.OS !== 'android' || starting || useAds.getState().ready) return;
  starting = true;
  try {
    let info: AdsConsentInfo;
    try {
      info = await AdsConsent.gatherConsent();
    } catch {
      // Offline or no form available: the answer given in an earlier session still counts.
      info = await AdsConsent.getConsentInfo();
    }
    savePrivacyOptions(info);
    if (!info.canRequestAds) return;
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG });
    await mobileAds().initialize();
    useAds.setState({ ready: true });
  } catch (e) {
    // The app works the same without ads.
    console.warn('Ads did not start', e);
  } finally {
    starting = false;
  }
}

/** Lets the user change the ad consent (Settings). */
export async function openAdPrivacyOptions(): Promise<void> {
  const info = await AdsConsent.showPrivacyOptionsForm();
  savePrivacyOptions(info);
  if (!info.canRequestAds) useAds.setState({ ready: false });
  else await startAds();
}

function savePrivacyOptions(info: AdsConsentInfo) {
  useAds.setState({
    privacyOptions:
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
  });
}
