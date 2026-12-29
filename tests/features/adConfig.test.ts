import { BANNER_UNIT_ID, INTERSTITIAL_UNIT_ID, REAL_ADS } from '@/features/ads/config';

jest.mock('react-native-google-mobile-ads', () => ({
  TestIds: { BANNER: 'test-banner', INTERSTITIAL: 'test-interstitial' },
}));

type Config = typeof import('@/features/ads/config');

/** The config as a release build evaluates it (`__DEV__` false). */
function releaseConfig(): Config {
  const g = globalThis as unknown as { __DEV__: boolean };
  const dev = g.__DEV__;
  let config!: Config;
  g.__DEV__ = false;
  try {
    jest.isolateModules(() => {
      config = require('@/features/ads/config');
    });
  } finally {
    g.__DEV__ = dev;
  }
  return config;
}

test('development builds always use the test ad units', () => {
  expect(BANNER_UNIT_ID).toBe('test-banner');
  expect(INTERSTITIAL_UNIT_ID).toBe('test-interstitial');
});

test('release builds use the real ad units only when REAL_ADS is on', () => {
  const config = releaseConfig();
  expect(config.REAL_ADS).toBe(REAL_ADS);
  if (REAL_ADS) {
    expect(config.BANNER_UNIT_ID).toMatch(/^ca-app-pub-\d+\/\d+$/);
    expect(config.INTERSTITIAL_UNIT_ID).toMatch(/^ca-app-pub-\d+\/\d+$/);
  } else {
    expect(config.BANNER_UNIT_ID).toBe('test-banner');
    expect(config.INTERSTITIAL_UNIT_ID).toBe('test-interstitial');
  }
});
