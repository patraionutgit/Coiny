import { View } from 'react-native';

import { formatMoney, spokenMoney } from '@/domain/money';
import type { Summary } from '@/domain/transfers';
import { t } from '@/i18n';
import { Pill } from '@/ui/Chip';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { spacing } from '@/ui/tokens';

type Props = {
  summary: Summary;
  /** The type the list is filtered by, highlighted. */
  activeType?: 'income' | 'expense' | null;
  /** When set, Income and Expenses are buttons. */
  onToggleType?: (type: 'income' | 'expense') => void;
};

/** Income / expenses / balance pills for the shown month. */
export function SummaryPills({ summary, activeType, onToggleType }: Props) {
  const { colors } = useTheme();
  const items = [
    {
      type: 'income' as const,
      label: t('summary.income'),
      value: summary.income,
      color: 'incomeText' as const,
      activeColor: colors.income,
      activeBackground: colors.incomeSoft,
    },
    {
      type: 'expense' as const,
      label: t('summary.expenses'),
      value: summary.expenses,
      color: 'expenseText' as const,
      activeColor: colors.expense,
      activeBackground: colors.expenseSoft,
    },
    { type: null, label: t('summary.balance'), value: summary.balance, color: 'text' as const },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {items.map(({ type, label, value, color, activeColor, activeBackground }) => (
        <Pill
          key={label}
          accessibilityLabel={`${label}: ${spokenMoney(value)}`}
          selected={type !== null && type === activeType}
          activeColor={activeColor}
          activeBackground={activeBackground}
          onPress={type && onToggleType ? () => onToggleType(type) : undefined}>
          <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
            {label}
          </Text>
          <Text variant="bodyMedium" weight="700" tabular color={color} numberOfLines={2}>
            {formatMoney(value)}
          </Text>
        </Pill>
      ))}
    </View>
  );
}
