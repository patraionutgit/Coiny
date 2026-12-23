import { create } from 'zustand';

/** The 50 dp banner and some space between it and the tabs, against accidental taps. */
export const BANNER_HEIGHT = 58;

/** State of the ads for this run of the app (nothing is saved; the consent is kept by Google's SDK). */
export const useAds = create<{
  /** The consent rules allow requesting ads and the SDK has started. */
  ready: boolean;
  /** The user must be able to change the ad consent from Settings (EU, UK…). */
  privacyOptions: boolean;
  /** The last banner request failed (e.g. offline), so its room is given back. */
  failed: boolean;
}>(() => ({
  ready: false,
  privacyOptions: false,
  failed: false,
}));
