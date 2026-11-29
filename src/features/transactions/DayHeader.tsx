import { View } from 'react-native';

import { formatDayHeader, type LocalDate } from '@/domain/dates';
import { formatMoney, spokenMoney, type Bani } from '@/domain/money';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { spacing } from '@/ui/tokens';

/**
 * A day's heading in a transaction list: the date, then what came in (green) and what went out
 * (red) that day, shown apart rather than netted.
 */
export function DayHeader({
  date,
  income,
  expenses,
  compact = false,
}: {
  date: LocalDate;
  income: Bani;
  expenses: Bani;
  /** Less space above (lists inside a card layout). */
  compact?: boolean;
}) {
  const parts = [
    income > 0 ? `${t('summary.income')} ${spokenMoney(income)}` : null,
    expenses > 0 ? `${t('summary.expenses')} ${spokenMoney(expenses)}` : null,
  ].filter(Boolean);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[formatDayHeader(date), ...parts].join(', ')}
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: spacing.md,
        paddingTop: compact ? spacing.sm : spacing.lg,
        paddingBottom: compact ? 0 : spacing.sm,
        paddingHorizontal: 2,
      }}>
      <Text variant="captionMedium" weight="600" color="textSubtle">
        {formatDayHeader(date)}
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        {income > 0 ? (
          <Text variant="captionMedium" weight="700" tabular color="incomeText">
            {formatMoney(income, { sign: 'always' })}
          </Text>
        ) : null}
        {expenses > 0 ? (
          <Text variant="captionMedium" weight="700" tabular color="expenseText">
            {formatMoney(-expenses, { sign: 'always' })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
