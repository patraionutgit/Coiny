import { useDbQuery } from '@/db/DatabaseProvider';
import { getSettings } from '@/repositories/settings';

import { BANNER_HEIGHT, useAds } from './store';

/** Height taken by the banner under the bottom bar; 0 without ads (ad-free version, no consent, offline). */
export function useAdRoom(): number {
  const adFree = useDbQuery((d) => getSettings(d).adFree);
  const { ready, failed } = useAds();
  return adFree || !ready || failed ? 0 : BANNER_HEIGHT;
}
