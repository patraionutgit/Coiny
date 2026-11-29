import { router } from 'expo-router';
import { ArrowLeft, Pencil } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { endOfDay } from '@/domain/creditCard';
import { addDays } from '@/domain/dates';
import { formatMoney, spokenMoney } from '@/domain/money';
import { monthRange } from '@/domain/periods';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { accountBalanceOf, getAccount } from '@/repositories/accounts';
import { monthStartOf } from '@/repositories/monthStart';
import { periodSummary } from '@/repositories/stats';
import { groupByDay, listTransactions, rowTitle } from '@/repositories/transactions';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MonthSwitcher } from '@/ui/MonthSwitcher';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { spacing } from '@/ui/tokens';

import { DayHeader } from '../transactions/DayHeader';
import { SummaryPills } from '../transactions/SummaryPills';
import { rowSubtitle } from '../transactions/subtitle';
import { RowAmount, RowTile } from '../transactions/TransactionRowView';

/**
 * One account seen from its own side: every transaction that touches it, transfers signed
 * from this account (a transfer into savings shows "+"), with the running balance.
 */
export function AccountDetailScreen({ id }: { id: string }) {
  const { colors } = useTheme();
  const { month, shift, setMonth } = usePeriod();
  const data = useDbQuery((d) => {
    const account = getAccount(d, id);
    if (!account) return null;
    const range = monthRange(month, monthStartOf(d));
    const view = { kind: 'account' as const, accountId: id };
    const items = listTransactions(d, { range, view });
    // Running balance, newest first: start from the balance at the end of the shown month.
    let running = accountBalanceOf(d, id, endOfDay(addDays(range.end, -1)));
    const balanceAfter = new Map<string, number>();
    for (const item of items) {
      balanceAfter.set(item.id, running);
      running -= item.effect.signed;
    }
    return {
      account,
      balance: accountBalanceOf(d, id),
      summary: periodSummary(d, range, view, true),
      days: groupByDay(items),
      balanceAfter,
    };
  });

  // In the month picker: how each month ended for this account (in − out), null when empty.
  const monthResults = (year: number) => {
    const monthStart = monthStartOf(db);
    const view = { kind: 'account' as const, accountId: id };
    return Array.from({ length: 12 }, (_, i) => {
      const s = periodSummary(db, monthRange({ year, month: i + 1 }, monthStart), view, true);
      return s.income === 0 && s.expenses === 0 && s.transfersNet === 0 ? null : s.balance;
    });
  };

  if (!data) return <Screen title="" />;
  const { account, balance, summary, days, balanceAfter } = data;

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          icon={ArrowLeft}
          variant="plain"
          label={t('category.back')}
          onPress={() => router.back()}
        />
        <Text variant="sectionTitle" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {`${account.emoji} ${account.name}`}
        </Text>
        <IconButton
          icon={Pencil}
          variant="plain"
          label={t('accounts.edit')}
          onPress={() => router.push({ pathname: '/account/edit/[id]', params: { id } })}
        />
      </View>
      <View
        style={{ alignItems: 'center' }}
        accessible
        accessibilityLabel={`${t('accounts.balance')}: ${spokenMoney(balance)}`}>
        <Text variant="caption" color="textMuted">
          {t('accounts.balance')}
        </Text>
        <Text variant="heroAmount" tabular color={balance < 0 ? 'expenseText' : 'text'}>
          {formatMoney(balance)}
        </Text>
      </View>
      <MonthSwitcher month={month} onShift={shift} onSelect={setMonth} results={monthResults} />
      <SummaryPills summary={summary} />
    </View>
  );

  return (
    <Screen header={header}>
      {days.length === 0 ? (
        <EmptyState emoji={account.emoji} text={t('accounts.noTransactions')} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {days.map((day) => (
            <View key={day.date} style={{ gap: spacing.sm }}>
              <DayHeader date={day.date} income={day.income} expenses={day.expenses} compact />
              <Card padded={false}>
                {day.items.map((item, i) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md + 2,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.divider,
                    }}>
                    <RowTile item={item} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {rowTitle(item)}
                      </Text>
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {item.type === 'transfer'
                          ? rowSubtitle(item).replace(/ (din|în) contul curent/, '')
                          : rowSubtitle(item)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <RowAmount item={item} />
                      <Text variant="caption" color="textMuted" tabular style={{ fontSize: 11 }}>
                        {t('accounts.runningBalance', {
                          amount: formatMoney(balanceAfter.get(item.id) ?? 0),
                        })}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </Card>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
