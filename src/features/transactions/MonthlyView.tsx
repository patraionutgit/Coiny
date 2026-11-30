import { Pressable, View } from 'react-native';

import { monthName } from '@/domain/dates';
import { formatMoney, spokenMoney } from '@/domain/money';
import type { MonthKey } from '@/domain/periods';
import type { Summary } from '@/domain/transfers';
import { t } from '@/i18n';
import { Card } from '@/ui/Card';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { spacing } from '@/ui/tokens';

export type MonthRow = { month: MonthKey; summary: Summary; count: number };

type Props = {
  rows: readonly MonthRow[];
  current: MonthKey;
  onOpen: (month: MonthKey) => void;
};

function Figures({ summary, strong }: { summary: Summary; strong?: boolean }) {
  return (
    <View style={{ alignItems: 'flex-end', gap: 1 }}>
      <Text
        variant={strong ? 'bodyStrong' : 'bodyMedium'}
        weight="700"
        tabular
        color={summary.balance < 0 ? 'expenseText' : 'text'}>
        {formatMoney(summary.balance, { sign: 'auto' })}
      </Text>
      <Text variant="caption" tabular color="textMuted">
        <Text variant="caption" tabular color="incomeText">
          {`+${formatMoney(summary.income, { currency: false })}`}
        </Text>
        {'  '}
        <Text variant="caption" tabular color="expenseText">
          {`−${formatMoney(summary.expenses, { currency: false })}`}
        </Text>
      </Text>
    </View>
  );
}

/** Monthly view: one row per month of the year (balance, with income / expenses), then the year total. */
export function MonthlyView({ rows, current, onOpen }: Props) {
  const { colors } = useTheme();
  const year = rows.reduce<Summary>(
    (s, r) => ({
      income: s.income + r.summary.income,
      expenses: s.expenses + r.summary.expenses,
      transfersNet: s.transfersNet + r.summary.transfersNet,
      balance: s.balance + r.summary.balance,
    }),
    { income: 0, expenses: 0, transfersNet: 0, balance: 0 },
  );
  return (
    <View style={{ gap: spacing.md }}>
      <Card padded={false}>
        {rows.map((r, i) => {
          const isCurrent = r.month.year === current.year && r.month.month === current.month;
          return (
            <Pressable
              key={`${r.month.year}-${r.month.month}`}
              accessibilityRole="button"
              accessibilityLabel={`${monthName(r.month.month)}: ${t('summary.balance')} ${spokenMoney(r.summary.balance)}, ${t('summary.income')} ${spokenMoney(r.summary.income)}, ${t('summary.expenses')} ${spokenMoney(r.summary.expenses)}`}
              onPress={() => onOpen(r.month)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.md,
                borderTopWidth: i === 0 ? 0 : 1,
                borderTopColor: colors.divider,
                backgroundColor: isCurrent ? colors.accentSoft : 'transparent',
              }}>
              <View style={{ flex: 1 }}>
                <Text
                  variant="bodyStrong"
                  color={isCurrent ? 'accentStrong' : r.count ? 'text' : 'textMuted'}>
                  {monthName(r.month.month)}
                </Text>
                <Text variant="caption" color="textMuted">
                  {r.count === 1 ? t('monthly.countOne') : t('monthly.count', { count: r.count })}
                </Text>
              </View>
              {r.count ? <Figures summary={r.summary} /> : null}
            </Pressable>
          );
        })}
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="sectionTitle" style={{ flex: 1 }}>
          {t('monthly.yearTotal', { year: rows[0]?.month.year ?? '' })}
        </Text>
        <Figures summary={year} strong />
      </Card>
    </View>
  );
}
