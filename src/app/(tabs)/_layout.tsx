import { Tabs } from 'expo-router/js-tabs';

import { BottomNav } from '@/ui/BottomNav';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const { colors } = useTheme();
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
