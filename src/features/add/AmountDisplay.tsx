import { forwardRef, useImperativeHandle } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { displayExpression, evaluate, hasOperation } from '@/domain/calculator';
import { getCurrency } from '@/domain/currencies';
import { formatMoney, separators } from '@/domain/money';
import { getLanguage, t } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { typography } from '@/ui/tokens';

export type AmountDisplayHandle = { shake: () => void };

type Props = {
  expr: string;
  color: string;
  onPress?: () => void;
  /** Error text under the amount (replaces the calculator result). */
  error?: string | null;
  /** Hint line under the amount when there is no operation (the transfer's balance-after line). */
  hint?: string | null;
};

/** Thousands dots in each operand's integer part: "35200+1,5" → "35.200+1,5". */
function groupDigits(expr: string): string {
  return expr.replace(/\d+(?=(,\d*)?(?:[+−×÷]|$))/g, (digits) =>
    digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.'),
  );
}

/** The typed expression (always "1.234,5" style) in the UI language's separators. */
function localize(text: string): string {
  const { group, decimal } = separators();
  return text.replace(/[.,]/g, (ch) => (ch === '.' ? group : decimal));
}

/** Missing decimals after a comma, shown muted ("45,5" → "0"), so the input reads as 2 decimals. */
function pendingDecimals(expr: string): string {
  const match = /,(\d?)$/.exec(expr);
  if (!match) return '';
  return '0'.repeat(2 - (match[1]?.length ?? 0));
}

/** Big centred amount with caret, the currency symbol and the live calculator result. */
export const AmountDisplay = forwardRef<AmountDisplayHandle, Props>(function AmountDisplay(
  { expr, color, onPress, error, hint },
  ref,
) {
  const { colors } = useTheme();
  const offset = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  useImperativeHandle(ref, () => ({
    shake: () => {
      offset.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-6, { duration: 50 }),
        withTiming(6, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      );
    },
  }));

  const empty = expr === '';
  const shown = empty ? '0' : localize(displayExpression(groupDigits(expr)));
  const currency = getCurrency();
  const symbolFirst = getLanguage() === 'en' && currency.symbolFirstInEnglish;
  const symbol = (
    <Text
      weight="700"
      style={{ fontSize: 24, color, marginRight: symbolFirst ? 4 : 0 }}
      maxFontSizeMultiplier={1.2}>
      {currency.symbol}
    </Text>
  );
  const pending = pendingDecimals(expr);
  const result = hasOperation(expr) ? `= ${formatMoney(evaluate(expr))}` : (hint ?? '');
  const size = expr.length > 14 ? 30 : expr.length > 9 ? 38 : typography.amountInput.fontSize;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('add.amountA11y')}: ${empty ? '0' : formatMoney(evaluate(expr))}`}
      onPress={onPress}
      style={{ alignItems: 'center', gap: 2, paddingVertical: 4 }}>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center' }, shakeStyle]}>
        {symbolFirst ? symbol : null}
        <Text
          tabular
          weight="800"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.2}
          style={{
            fontSize: size,
            letterSpacing: -0.03 * size,
            color: empty ? colors.borderStrong : color,
          }}>
          {shown}
          {pending ? <Text style={{ fontSize: size, color: colors.borderStrong }}>{pending}</Text> : null}
        </Text>
        <View
          style={{ width: 2, height: size * 0.9, marginLeft: 3, marginRight: 6, backgroundColor: color }}
        />
        {symbolFirst ? null : symbol}
      </Animated.View>
      <Text
        variant="captionMedium"
        weight="400"
        tabular
        color={error ? 'expenseText' : 'textMuted'}
        style={{ minHeight: 17 }}>
        {error ?? result}
      </Text>
    </Pressable>
  );
});
