import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type ViewStyle } from 'react-native';

import { useTheme } from './theme';
import { radius, sizes } from './tokens';

type Props = {
  icon: LucideIcon;
  /** Romanian screen-reader label (required: the button has no visible text). */
  label: string;
  onPress?: () => void;
  variant?: 'outlined' | 'plain';
  style?: ViewStyle;
};

export function IconButton({ icon: Icon, label, onPress, variant = 'outlined', style }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: sizes.touchTarget,
          height: sizes.touchTarget,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: variant === 'outlined' ? colors.surface : 'transparent',
          borderWidth: variant === 'outlined' ? 1 : 0,
          borderColor: colors.borderStrong,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
        style,
      ]}>
      <Icon size={20} strokeWidth={2} color={colors.textBody} />
    </Pressable>
  );
}
