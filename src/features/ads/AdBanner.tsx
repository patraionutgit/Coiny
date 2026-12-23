import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { useDbQuery } from '@/db/DatabaseProvider';
import { useIsLocked } from '@/features/lock/lockState';
import { getSettings } from '@/repositories/settings';

import { BANNER_UNIT_ID } from './config';
import { startAds } from './consent';
import { useAds } from './store';
import { useAdRoom } from './useAdRoom';

/**
 * Banner under the bottom bar. Its room is kept from the moment ads are allowed, so the bar does
 * not move under the finger when the ad arrives. Nothing is loaded in the ad-free version or
 * while the app is locked.
 */
export function AdBanner() {
  const adFree = useDbQuery((d) => getSettings(d).adFree);
  const locked = useIsLocked((s) => s.locked);
  const ready = useAds((s) => s.ready);
  const height = useAdRoom();
  const [attempt, setAttempt] = useState(0);
  const enabled = !adFree && !locked;

  useEffect(() => {
    if (!enabled) return;
    startAds();
    // Back in the app: try again what failed (usually no internet).
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      startAds();
      if (useAds.getState().failed) setAttempt((n) => n + 1);
    });
    return () => sub.remove();
  }, [enabled]);

  if (!enabled || !ready) return <View style={{ height }} />;
  return (
    <View style={{ height, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
      <BannerAd
        key={attempt}
        unitId={BANNER_UNIT_ID}
        // 320 × 50. The adaptive sizes take over 120 dp here, too much for a bottom bar.
        size={BannerAdSize.BANNER}
        onAdLoaded={() => useAds.setState({ failed: false })}
        onAdFailedToLoad={() => useAds.setState({ failed: true })}
      />
    </View>
  );
}
