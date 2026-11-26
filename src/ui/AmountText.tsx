import { formatMoney, spokenMoney, type Bani, type FormatOptions } from '@/domain/money';

import { Text, type TextProps } from './Text';
import type { ColorTokens } from './tokens';

export type AmountTone = 'auto' | 'income' | 'expense' | 'transfer' | 'neutral';

type Props = Omit<TextProps, 'children' | 'color'> & {
  amount: Bani;
  tone?: AmountTone;
  format?: FormatOptions;
};

const toneColor: Record<Exclude<AmountTone, 'auto'>, keyof ColorTokens> = {
  income: 'incomeText',
  expense: 'expenseText',
  transfer: 'transferText',
  neutral: 'text',
};

/** Formats bani in ro-RO style and colours it by sign (or by an explicit tone). */
export function AmountText({ amount, tone = 'auto', format, weight = '600', ...rest }: Props) {
  const resolved: Exclude<AmountTone, 'auto'> =
    tone !== 'auto' ? tone : amount > 0 ? 'income' : amount < 0 ? 'expense' : 'neutral';
  const sign = format?.sign ?? (tone === 'auto' ? 'always' : 'auto');
  return (
    <Text
      tabular
      weight={weight}
      color={toneColor[resolved]}
      accessibilityLabel={spokenMoney(amount)}
      {...rest}>
      {formatMoney(amount, { ...format, sign })}
    </Text>
  );
}
