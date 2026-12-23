import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { AdBanner } from '@/features/ads/AdBanner';
import { usePeriod } from '@/features/period/store';
import { listAccountsWithBalances } from '@/repositories/accounts';
import { getSettings } from '@/repositories/settings';
import { monthStartOf } from '@/repositories/monthStart';
import { BottomNav } from '@/ui/BottomNav';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  // A fresh install (no onboarding, no accounts) starts with the onboarding flow.
  const needsOnboarding = useDbQuery(
    (d) => !getSettings(d).onboardingDone && listAccountsWithBalances(d).length === 0,
  );
  // Start on the current month as the user cuts months (start day or salary day).
  useEffect(() => {
    usePeriod.getState().resetToToday(monthStartOf(db));
  }, []);
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      tabBar={(props) => (
        <BottomNav
          {...props}
          footer={<AdBanner />}
          onTabPress={(name) => {
            // Tapping Home or Transactions (also when already there) brings back the current month.
            if (name === 'index' || name === 'transactions')
              usePeriod.getState().resetToToday(monthStartOf(db));
          }}
        />
      )}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="accounts" />
    </Tabs>
  );
}
