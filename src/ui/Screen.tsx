import type { ReactNode } from 'react';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAdRoom } from '@/features/ads/useAdRoom';

import { Text } from './Text';
import { useTheme } from './theme';
import { sizes, spacing } from './tokens';

type Props = {
  title?: string;
  /** Buttons shown at the right of the title. */
  actions?: ReactNode;
  /** Replaces the default title row. */
  header?: ReactNode;
  scroll?: boolean;
  children?: ReactNode;
  contentStyle?: ViewStyle;
};

/** Screen container: background, safe area, title row and room for the floating bottom nav. */
export function Screen({ title, actions, header, scroll = true, children, contentStyle }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomRoom = sizes.tabBarHeight + insets.bottom + useAdRoom() + spacing.xxl;

  const head =
    header ??
    (title || actions ? (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: sizes.touchTarget,
          marginBottom: spacing.lg,
        }}>
        {title ? (
          <Text variant="screenTitle" accessibilityRole="header">
            {title}
          </Text>
        ) : (
          <View />
        )}
        {actions ? <View style={{ flexDirection: 'row', gap: spacing.sm }}>{actions}</View> : null}
      </View>
    ) : null);

  const body = (
    <>
      {head}
      {children}
    </>
  );

  const padding: ViewStyle = {
    paddingTop: insets.top + spacing.lg,
    paddingHorizontal: spacing.screenX,
    paddingBottom: bottomRoom,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {body}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>{body}</View>
      )}
    </View>
  );
}
