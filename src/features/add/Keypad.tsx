import * as Haptics from 'expo-haptics';
import { Delete } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { KeypadKey } from '@/domain/calculator';
import { separators } from '@/domain/money';
import { t, type StringKey } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius } from '@/ui/tokens';

const CALC_ROWS: KeypadKey[][] = [
  ['1', '2', '3', '÷'],
  ['4', '5', '6', '×'],
  ['7', '8', '9', '−'],
  [',', '0', '⌫', '+'],
];
const DIGIT_ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [',', '0', '⌫'],
];

const LABELS: Partial<Record<KeypadKey, StringKey>> = {
  '⌫': 'keypad.backspace',
  ',': 'keypad.comma',
  '+': 'keypad.plus',
  '−': 'keypad.minus',
  '×': 'keypad.times',
  '÷': 'keypad.divide',
};

const isOp = (k: KeypadKey) => k === '+' || k === '−' || k === '×' || k === '÷';

type Props = { onPress: (key: KeypadKey) => void; withOperators?: boolean };

/** Custom numeric keypad: 4×4 with calculator operators, or 3×4 digits only (transfers). */
export function Keypad({ onPress, withOperators = true }: Props) {
  const { colors } = useTheme();
  const rows = withOperators ? CALC_ROWS : DIGIT_ROWS;
  return (
    <View style={{ gap: 6 }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 6 }}>
          {row.map((key) => {
            const op = isOp(key);
            const label = LABELS[key];
            return (
              <Pressable
                key={key}
                testID={`key-${key}`}
                accessibilityRole="button"
                accessibilityLabel={label ? t(label) : key}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onPress(key);
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  height: 52,
                  borderRadius: radius.tile + 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: op ? colors.accentSoft2 : pressed ? colors.border : colors.surface,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.borderStrong,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                })}>
                {key === '⌫' ? (
                  <Delete size={22} color={colors.text} strokeWidth={2} />
                ) : (
                  <Text
                    style={{ fontSize: op ? 20 : 22 }}
                    weight="600"
                    color={op ? 'accentStrong' : 'text'}
                    maxFontSizeMultiplier={1.2}>
                    {key === ',' ? separators().decimal : key}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
