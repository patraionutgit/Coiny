import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import type { ColorTokens } from './tokens';
import { radius } from './tokens';

export type Segment<T extends string> = {
  value: T;
  label: string;
  disabled?: boolean;
  /** Text colour of the active segment (default: text). */
  activeColor?: keyof ColorTokens;
};

type Props<T extends string> = {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Called when a disabled segment is tapped (e.g. to show "În curând"). */
  onDisabledPress?: (value: T) => void;
};

/** Grey track with a white active segment (Listă · Calendar · Lunar, Cheltuieli | Venituri). */
export function SegmentedControl<T extends string>({ segments, value, onChange, onDisabledPress }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceMuted,
        borderRadius: radius.md - 2,
        padding: 4,
        gap: 4,
      }}>
      {segments.map((s) => {
        const active = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled: s.disabled }}
            onPress={() => (s.disabled ? onDisabledPress?.(s.value) : onChange(s.value))}
            style={{
              flex: 1,
              minHeight: 38,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.segmentActive : 'transparent',
              shadowColor: '#101828',
              shadowOpacity: active ? 0.08 : 0,
              shadowRadius: 2,
              shadowOffset: { width: 0, height: 1 },
              elevation: active ? 1 : 0,
            }}>
            <Text
              variant="captionMedium"
              weight="600"
              color={active ? (s.activeColor ?? 'text') : s.disabled ? 'textMuted' : 'textSubtle'}>
              {s.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
