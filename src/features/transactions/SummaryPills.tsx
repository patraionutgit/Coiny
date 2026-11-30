import { View } from 'react-native';

import { formatMoney, spokenMoney } from '@/domain/money';
import type { Summary } from '@/domain/transfers';
import { t } from '@/i18n';
import { Pill } from '@/ui/Chip';
import { Text } from '@/ui/Text';
import { spacing } from '@/ui/tokens';

/** Income / expenses / balance pills for the shown month. */
export function SummaryPills({ summary }: { summary: Summary }) {
  const items = [
    { label: t('summary.income'), value: summary.income, color: 'incomeText' as const },
    { label: t('summary.expenses'), value: summary.expenses, color: 'expenseText' as const },
    { label: t('summary.balance'), value: summary.balance, color: 'text' as const },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {items.map((item) => (
        <Pill key={item.label}>
          <View accessible accessibilityLabel={`${item.label}: ${spokenMoney(item.value)}`}>
            <Text variant="caption" color="textMuted" style={{ fontSize: 11 }}>
              {item.label}
            </Text>
            <Text variant="bodyMedium" weight="700" tabular color={item.color} numberOfLines={2}>
              {formatMoney(item.value)}
            </Text>
          </View>
        </Pill>
      ))}
    </View>
  );
}
