import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Search, SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { formatDayHeader, type LocalDate } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { monthRange } from '@/domain/periods';
import type { View as TxnView } from '@/domain/transfers';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { getPrimaryAccount } from '@/repositories/accounts';
import { getSettings, setSetting } from '@/repositories/settings';
import { periodSummary } from '@/repositories/stats';
import {
  deleteTransaction,
  groupByDay,
  listTransactions,
  restoreTransaction,
  type TransactionListItem,
} from '@/repositories/transactions';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MonthSwitcher } from '@/ui/MonthSwitcher';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { sizes, spacing } from '@/ui/tokens';

import { useHighlight } from './highlight';
import { SummaryPills } from './SummaryPills';
import { closeOpenRow, SwipeRow } from './SwipeRow';

type ListEntry =
  | { kind: 'header'; key: string; date: LocalDate; total: number }
  | { kind: 'row'; key: string; item: TransactionListItem; first: boolean; last: boolean };

function flatten(items: TransactionListItem[]): ListEntry[] {
  const entries: ListEntry[] = [];
  for (const day of groupByDay(items)) {
    entries.push({ kind: 'header', key: `h-${day.date}`, date: day.date, total: day.total });
    day.items.forEach((item, i) =>
      entries.push({ kind: 'row', key: item.id, item, first: i === 0, last: i === day.items.length - 1 }),
    );
  }
  return entries;
}

/** Tranzacții: month switcher, summary pills, transactions grouped by day with swipe actions. */
export function TransactionsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { month, shift } = usePeriod();
  const highlightId = useHighlight((s) => s.id);
  const setHighlight = useHighlight((s) => s.set);
  const listRef = useRef<FlashListRef<ListEntry>>(null);
  const [segment, setSegment] = useState<'list' | 'calendar' | 'monthly'>('list');

  const data = useDbQuery((d) => {
    const settings = getSettings(d);
    const primary = getPrimaryAccount(d);
    const view: TxnView = { kind: 'overview', perspectiveAccountId: primary?.id ?? '' };
    const range = monthRange(month, settings.monthStartDay);
    return {
      showHint: settings.showSwipeHint,
      summary: periodSummary(d, range, view, settings.includeTransfersInSold),
      items: listTransactions(d, { range, view }),
    };
  });
  const entries = useMemo(() => flatten(data.items), [data.items]);

  // Scroll to a freshly copied row, then clear the highlight after the fade.
  useEffect(() => {
    if (!highlightId) return;
    const index = entries.findIndex((e) => e.kind === 'row' && e.item.id === highlightId);
    if (index >= 0) listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.3 });
    const timer = setTimeout(() => setHighlight(null), 2200);
    return () => clearTimeout(timer);
  }, [highlightId, entries, setHighlight]);

  const markActionUsed = () => {
    if (data.showHint) setSetting(db, 'showSwipeHint', false);
  };

  const remove = (item: TransactionListItem) => {
    deleteTransaction(db, item.id);
    toast({
      message: t('add.deleted'),
      actionLabel: t('add.undo'),
      onAction: () => restoreTransaction(db, item.id),
    });
  };

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="screenTitle" accessibilityRole="header">
          {t('transactions.title')}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <IconButton
            icon={Search}
            label={t('common.search')}
            onPress={() => toast({ message: t('common.comingSoon') })}
          />
          <IconButton
            icon={SlidersHorizontal}
            label={t('common.filter')}
            onPress={() => toast({ message: t('common.comingSoon') })}
          />
        </View>
      </View>
      <MonthSwitcher
        month={month}
        onShift={(delta) => {
          closeOpenRow();
          shift(delta);
        }}
      />
      <SegmentedControl
        value={segment}
        onChange={setSegment}
        onDisabledPress={() => toast({ message: t('common.comingSoon') })}
        segments={[
          { value: 'list', label: t('transactions.list') },
          { value: 'calendar', label: t('transactions.calendar'), disabled: true },
          { value: 'monthly', label: t('transactions.monthly'), disabled: true },
        ]}
      />
      <SummaryPills summary={data.summary} />
      {data.showHint && entries.length > 0 ? (
        <Text variant="caption" color="textMuted">
          {t('transactions.hint')}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + spacing.lg }}>
      <FlashList
        ref={listRef}
        data={entries}
        keyExtractor={(e) => e.key}
        getItemType={(e) => e.kind}
        onScrollBeginDrag={closeOpenRow}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <EmptyState
            emoji="🧾"
            text={t('transactions.empty')}
            ctaLabel={t('transactions.emptyCta')}
            onCta={() => router.push('/transaction/new')}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: spacing.screenX,
          paddingBottom: sizes.tabBarHeight + insets.bottom + spacing.xxxl,
        }}
        renderItem={({ item: entry }) =>
          entry.kind === 'header' ? (
            <View
              accessibilityRole="header"
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                paddingTop: spacing.lg,
                paddingBottom: spacing.sm,
                paddingHorizontal: 2,
              }}>
              <Text variant="captionMedium" weight="600" color="textSubtle">
                {formatDayHeader(entry.date)}
              </Text>
              <Text variant="captionMedium" weight="600" tabular color="textSubtle">
                {formatMoney(entry.total, { sign: 'auto' })}
              </Text>
            </View>
          ) : (
            <SwipeRow
              item={entry.item}
              first={entry.first}
              last={entry.last}
              highlighted={entry.item.id === highlightId}
              onActionUsed={markActionUsed}
              onCopy={(item) => router.push({ pathname: '/transaction/copy', params: { id: item.id } })}
              onDelete={remove}
              onEdit={(item) => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })}
            />
          )
        }
      />
    </View>
  );
}
