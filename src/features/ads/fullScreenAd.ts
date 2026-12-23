import { AdEventType, InterstitialAd } from 'react-native-google-mobile-ads';

import { db } from '@/db/DatabaseProvider';
import { countAdded, isFullScreenAdDue } from '@/domain/adPacing';
import { datePart, nowLocal } from '@/domain/dates';
import { getSettings, setSetting } from '@/repositories/settings';

import { INTERSTITIAL_UNIT_ID } from './config';
import { useAds } from './store';

/** A loaded ad is valid for an hour; older ones are loaded again. */
const VALID_MS = 55 * 60_000;
/** Lets the add sheet close before the ad opens. */
const SHOW_DELAY_MS = 500;

let current: { ad: InterstitialAd; at: number } | null = null;

const today = () => datePart(nowLocal());

/** Loads the ad in advance, only when saving the next transaction could show it. */
export function prepareFullScreenAd(): void {
  const { adFree, adPacing } = getSettings(db);
  if (adFree || !useAds.getState().ready) return;
  if (!isFullScreenAdDue(countAdded(adPacing, today()), today())) return;
  if (current && Date.now() - current.at < VALID_MS) return;
  const ad = InterstitialAd.createForAdRequest(INTERSTITIAL_UNIT_ID);
  const entry = { ad, at: Date.now() };
  const forget = () => {
    if (current === entry) current = null;
  };
  // Counted as the day's ad only once it is really on screen.
  ad.addAdEventListener(AdEventType.OPENED, () =>
    setSetting(db, 'adPacing', { ...getSettings(db).adPacing, shownOn: today() }),
  );
  ad.addAdEventListener(AdEventType.CLOSED, forget);
  ad.addAdEventListener(AdEventType.ERROR, forget);
  current = entry;
  ad.load();
}

/** Call after the user added a transaction (not for edits). */
export function countTransactionAdded(): void {
  setSetting(db, 'adPacing', countAdded(getSettings(db).adPacing, today()));
}

/**
 * Shows the full-screen ad when one is due, after the transaction is saved and the sheet closes.
 * If it is not loaded yet nothing happens: the user never waits for an ad.
 */
export function showFullScreenAdIfDue(): void {
  const { adFree, adPacing } = getSettings(db);
  if (adFree || !useAds.getState().ready || !isFullScreenAdDue(adPacing, today())) return;
  const entry = current;
  if (!entry?.ad.loaded || Date.now() - entry.at > VALID_MS) return;
  setTimeout(() => {
    entry.ad.show().catch((e) => {
      current = null;
      console.warn('Full-screen ad not shown', e);
    });
  }, SHOW_DELAY_MS);
}
