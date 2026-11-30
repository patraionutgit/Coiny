import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import { addDays, datePart, nowLocal } from '@/domain/dates';
import { monthOf, monthRange } from '@/domain/periods';
import { summarize, type View as TxnView } from '@/domain/transfers';
import { t } from '@/i18n';
import { getPrimaryAccount } from '@/repositories/accounts';
import { getSettings } from '@/repositories/settings';
import { monthStartOf } from '@/repositories/monthStart';
import { groupByDay, listTransactions, type TransactionListItem } from '@/repositories/transactions';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { spacing } from '@/ui/tokens';

import { DayHeader } from './DayHeader';
import { deleteWithChoice } from './deleteFlow';
import { SummaryPills } from './SummaryPills';
import { TransactionRow } from './TransactionRow';

/**
 * Upcoming screen: transactions dated after today, soonest first. They count as spent (or received)
 * only on their day; until then their amount can be corrected (a bill placeholder).
 */
export function UpcomingScreen() {
  const toast = useToast();
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const data = useDbQuery((d) => {
    const settings = getSettings(d);
    const view: TxnView = { kind: 'overview', perspectiveAccountId: getPrimaryAccount(d)?.id ?? '' };
    const today = datePart(nowLocal());
    const tomorrow = addDays(today, 1);
    const end =
      scope === 'month' ? monthRange(monthOf(today, monthStartOf(d)), monthStartOf(d)).end : '9999-12-31';
    const items =
      tomorrow < end ? listTransactions(d, { range: { start: tomorrow, end }, view }).reverse() : [];
    return { items, summary: summarize(items, view, settings.includeTransfersInBalance) };
  });
  const days = groupByDay(data.items);
  const open = (item: TransactionListItem) =>
    router.push({ pathname: '/transaction/[id]', params: { id: item.id } });

  return (
    <Screen
      header={
        <View style={{ gap: spacing.md, marginBottom: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <IconButton
              icon={ArrowLeft}
              variant="plain"
              label={t('category.back')}
              onPress={() => router.back()}
            />
            <Text variant="screenTitle" accessibilityRole="header">
              {t('upcoming.title')}
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            {t('upcoming.hint')}
          </Text>
          <SegmentedControl
            value={scope}
            onChange={setScope}
            segments={[
              { value: 'month', label: t('upcoming.thisMonth') },
              { value: 'all', label: t('upcoming.all') },
            ]}
          />
          <SummaryPills summary={data.summary} />
        </View>
      }>
      {days.length === 0 ? (
        <EmptyState emoji="🗓️" text={t('upcoming.empty')} />
      ) : (
        <View>
          {days.map((day) => (
            <View key={day.date}>
              <DayHeader date={day.date} income={day.income} expenses={day.expenses} />
              {day.items.map((item, i) => (
                <TransactionRow
                  key={item.id}
                  item={item}
                  first={i === 0}
                  last={i === day.items.length - 1}
                  highlighted={false}
                  onCopy={(it) => router.push({ pathname: '/transaction/copy', params: { id: it.id } })}
                  onDelete={(it) => deleteWithChoice(it.id, toast)}
                  onEdit={open}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
