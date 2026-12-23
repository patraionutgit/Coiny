import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { ChartPie, House, List, Plus, WalletCards, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { t, type StringKey } from '@/i18n';

import { Text } from './Text';
import { useTheme } from './theme';
import { shadows, sizes, spacing } from './tokens';

const tabs: Record<string, { label: StringKey; icon: LucideIcon }> = {
  index: { label: 'tabs.home', icon: House },
  transactions: { label: 'tabs.transactions', icon: List },
  stats: { label: 'tabs.stats', icon: ChartPie },
  accounts: { label: 'tabs.accounts', icon: WalletCards },
};

const FAB_SIZE = 58;

/** Bottom navigation: Home, Transactions, raised +, Stats, Accounts. */
export function BottomNav({
  state,
  navigateToTab,
  insets,
  onTabPress,
  footer,
}: BottomTabBarProps & {
  /** Called before switching, with the tab name (Home resets to the current month). */
  onTabPress?: (name: string) => void;
  /** Shown under the tabs (the ad banner). */
  footer?: ReactNode;
}) {
  const { colors } = useTheme();

  const items = state.routes.map((route, index) => {
    const tab = tabs[route.name];
    if (!tab) return null;
    const focused = state.index === index;
    const Icon = tab.icon;
    const color = focused ? colors.accent : colors.textMuted;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={t(tab.label)}
        onPress={() => {
          onTabPress?.(route.name);
          navigateToTab(route.key);
        }}
        style={{ width: 64, minHeight: sizes.touchTarget, alignItems: 'center', gap: 4 }}>
        <Icon size={24} strokeWidth={2} color={color} />
        <Text
          variant="tabLabel"
          style={{ color }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={1.3}>
          {t(tab.label)}
        </Text>
      </Pressable>
    );
  });

  const fab = (
    <Pressable
      key="fab"
      accessibilityRole="button"
      accessibilityLabel={t('tabs.add')}
      onPress={() => router.push('/transaction/new')}
      style={({ pressed }) => [
        {
          width: FAB_SIZE,
          height: FAB_SIZE,
          marginTop: -24,
          borderRadius: 20,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
        shadows.fab,
      ]}>
      <Plus size={26} strokeWidth={2.5} color={colors.onAccent} />
    </Pressable>
  );

  const middle = Math.ceil(items.length / 2);
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingBottom: insets.bottom,
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}>
      <View
        style={{
          height: sizes.tabBarHeight + spacing.sm,
          paddingTop: spacing.sm,
          paddingHorizontal: spacing.sm,
          flexDirection: 'row',
          justifyContent: 'space-around',
          alignItems: 'flex-start',
        }}>
        {items.slice(0, middle)}
        {fab}
        {items.slice(middle)}
      </View>
      {footer}
    </View>
  );
}
