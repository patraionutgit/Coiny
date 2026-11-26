import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { useDbQuery } from '@/db/DatabaseProvider';
import { listAccountsWithBalances } from '@/repositories/accounts';
import { getSettings } from '@/repositories/settings';
import { BottomNav } from '@/ui/BottomNav';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  // A fresh install (no onboarding, no accounts) starts with the onboarding flow.
  const needsOnboarding = useDbQuery(
    (d) => !getSettings(d).onboardingDone && listAccountsWithBalances(d).length === 0,
  );
  if (needsOnboarding) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      tabBar={(props) => <BottomNav {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="stats" />
      <Tabs.Screen name="accounts" />
    </Tabs>
  );
}
