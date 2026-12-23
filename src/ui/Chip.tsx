import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 'dark' = filled dark when selected (period chips); 'accent' = soft accent (suggestions). */
  tone?: 'dark' | 'accent';
  left?: ReactNode;
};

/** Fully rounded selectable chip. */
export function Chip({ label, selected, onPress, tone = 'dark', left }: ChipProps) {
  const { colors, isDark } = useTheme();
  const filled = tone === 'accent' || selected;
  const bg =
    tone === 'accent'
      ? colors.accentSoft2
      : selected
        ? isDark
          ? colors.accent
          : colors.dark
        : colors.surface;
  const fg = tone === 'accent' ? 'accentStrong' : selected ? 'onDark' : 'textBody';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={{
        minHeight: 36,
        paddingHorizontal: spacing.md + 2,
        borderRadius: radius.pill,
        backgroundColor: bg,
        borderWidth: filled ? 0 : 1,
        borderColor: colors.borderStrong,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs + 2,
      }}>
      {left}
      <Text variant="captionMedium" color={fg} weight="600">
        {label}
      </Text>
    </Pressable>
  );
}

type PillProps = {
  children: ReactNode;
  /** Makes the pill a toggle button. */
  onPress?: () => void;
  selected?: boolean;
  /** Border and background while selected. */
  activeColor?: string;
  activeBackground?: string;
  accessibilityLabel?: string;
};

/** Small pill: label on top, value below (summary pills on Transactions). */
export function Pill({
  children,
  onPress,
  selected,
  activeColor,
  activeBackground,
  accessibilityLabel,
}: PillProps) {
  const { colors } = useTheme();
  const style = {
    flex: 1,
    backgroundColor: (selected && activeBackground) || colors.surface,
    borderColor: (selected && activeColor) || colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  };
  if (!onPress)
    return (
      <View accessible accessibilityLabel={accessibilityLabel} style={style}>
        {children}
      </View>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={style}>
      {children}
    </Pressable>
  );
}
