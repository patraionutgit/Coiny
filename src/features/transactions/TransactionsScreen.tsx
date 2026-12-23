import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDbQuery } from '@/db/DatabaseProvider';
import { addDays, datePart, nowLocal, type LocalDate } from '@/domain/dates';
import { monthOf, monthRange, type MonthKey } from '@/domain/periods';
import { activeFilterCount, isFiltering, matchesFilter, toggleType, type TxnFilter } from '@/domain/search';
import { summarize, type View as TxnView } from '@/domain/transfers';
import { useAdRoom } from '@/features/ads/useAdRoom';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { getPrimaryAccount, listAccountsWithBalances } from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import { getSettings } from '@/repositories/settings';
import { monthStartOf } from '@/repositories/monthStart';
import { periodSummary } from '@/repositories/stats';
import {
  groupByDay,
  isUpcoming,
  listTransactions,
  type TransactionListItem,
} from '@/repositories/transactions';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MonthSwitcher } from '@/ui/MonthSwitcher';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { Chip } from '@/ui/Chip';
import { fontFamily, radius, sizes, spacing } from '@/ui/tokens';

import { CalendarView } from './CalendarView';
import { DayHeader } from './DayHeader';
import { deleteWithChoice } from './deleteFlow';
import { FilterSheet } from './FilterSheet';
import { useTxnFilter } from './filterStore';
import { MonthlyView, type MonthRow } from './MonthlyView';
import { useHighlight } from './highlight';
import { SummaryPills } from './SummaryPills';
import { TransactionRow } from './TransactionRow';
import { UpcomingCard } from './UpcomingCard';

type ListEntry =
  | { kind: 'header'; key: string; date: LocalDate; income: number; expenses: number }
  | { kind: 'row'; key: string; item: TransactionListItem; first: boolean; last: boolean };

function flatten(items: TransactionListItem[]): ListEntry[] {
  const entries: ListEntry[] = [];
  for (const day of groupByDay(items)) {
    entries.push({
      kind: 'header',
      key: `h-${day.date}`,
      date: day.date,
      income: day.income,
      expenses: day.expenses,
    });
    day.items.forEach((item, i) =>
      entries.push({ kind: 'row', key: item.id, item, first: i === 0, last: i === day.items.length - 1 }),
    );
  }
  return entries;
}

/** Transactions screen: month switcher, summary pills, transactions grouped by day with swipe actions. */
export function TransactionsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const adRoom = useAdRoom();
  const toast = useToast();
  const { month, shift, setMonth } = usePeriod();
  const highlightId = useHighlight((s) => s.id);
  const setHighlight = useHighlight((s) => s.set);
  const listRef = useRef<FlashListRef<ListEntry>>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { filter, setFilter, segment, setSegment } = useTxnFilter();
  // A search looks through every month; filters alone apply to the shown month.
  const allMonths = filter.query.trim() !== '';
  const filtering = isFiltering(filter);

  const data = useDbQuery((d) => {
    const settings = getSettings(d);
    const primary = getPrimaryAccount(d);
    const view: TxnView = { kind: 'overview', perspectiveAccountId: primary?.id ?? '' };
    const startDay = monthStartOf(d);
    // The monthly view shows the whole year of the shown month; a search looks through every month.
    const range = allMonths
      ? { start: '0000-01-01', end: '9999-12-31' }
      : segment === 'monthly'
        ? {
            start: monthRange({ year: month.year, month: 1 }, startDay).start,
            end: monthRange({ year: month.year + 1, month: 1 }, startDay).start,
          }
        : monthRange(month, startDay);
    const all = listTransactions(d, { range, view });
    const items = filtering ? all.filter((item) => matchesFilter(item, filter)) : all;
    // In the month (or year) that contains today, what is dated after today is upcoming: it
    // is listed apart and is not counted as spent yet. A month still to come is all planned
    // and is shown in full; a search shows everything.
    const today = datePart(nowLocal());
    const split = !allMonths && range.start <= today && today < range.end;
    const upcoming = split ? items.filter((item) => isUpcoming(item, today)) : [];
    const past = split ? items.filter((item) => !isUpcoming(item, today)) : items;
    // Income and Expenses keep both totals while one of them filters the list, so the other can
    // still be tapped.
    const typeFiltered = filter.type === 'income' || filter.type === 'expense';
    const summaryFilter: TxnFilter = typeFiltered ? { ...filter, type: 'all' } : filter;
    const counted = typeFiltered
      ? all.filter((item) => matchesFilter(item, summaryFilter) && !(split && isUpcoming(item, today)))
      : past;
    const countedRange = split ? { start: range.start, end: addDays(today, 1) } : range;
    const currentMonth = monthOf(today, startDay);
    const categories = [...listCategoryTree(d, 'expense'), ...listCategoryTree(d, 'income')];
    const monthRows: MonthRow[] = Array.from({ length: 12 }, (_, i) => {
      const key: MonthKey = { year: month.year, month: i + 1 };
      const isCurrent = key.year === currentMonth.year && key.month === currentMonth.month;
      const inMonth = items.filter((item) => {
        const m = monthOf(datePart(item.occurredAt), startDay);
        return m.year === key.year && m.month === key.month && !(isCurrent && isUpcoming(item, today));
      });
      return {
        month: key,
        summary: summarize(inMonth, view, settings.includeTransfersInBalance),
        count: inMonth.length,
      };
    });
    return {
      range,
      weekStart: settings.weekStart,
      monthRows: segment === 'monthly' ? monthRows : [],
      summary: isFiltering(summaryFilter)
        ? summarize(counted, view, settings.includeTransfersInBalance)
        : periodSummary(d, countedRange, view, settings.includeTransfersInBalance),
      upcoming: {
        count: upcoming.length,
        ...summarize(upcoming, view, settings.includeTransfersInBalance),
      },
      /** The calendar shows every day of the month, planned ones included. */
      items,
      listItems: allMonths ? items : past,
      accountName: listAccountsWithBalances(d).find((a) => a.id === filter.accountId)?.name ?? '',
      categoryName: categories.find((c) => c.id === filter.categoryId)?.name ?? '',
      categoryKind: categories.find((c) => c.id === filter.categoryId)?.kind ?? null,
    };
  });
  const filterCount = activeFilterCount(filter);
  const activeChips: { key: string; label: string; clear: Partial<TxnFilter> }[] = [];
  // Income and Expenses show as the highlighted summary pill; a chip would push the pill away
  // from the finger that is about to tap it again.
  if (filter.type === 'transfer')
    activeChips.push({ key: 'type', label: t('filters.transfers'), clear: { type: 'all' } });
  if (filter.accountId)
    activeChips.push({ key: 'account', label: data.accountName, clear: { accountId: null } });
  if (filter.categoryId)
    activeChips.push({ key: 'category', label: data.categoryName, clear: { categoryId: null } });
  const entries = useMemo(() => flatten(data.listItems), [data.listItems]);

  // Scroll to a freshly copied row, then clear the highlight after the fade.
  useEffect(() => {
    if (!highlightId) return;
    const index = entries.findIndex((e) => e.kind === 'row' && e.item.id === highlightId);
    if (index >= 0) listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.3 });
    const timer = setTimeout(() => setHighlight(null), 2200);
    return () => clearTimeout(timer);
  }, [highlightId, entries, setHighlight]);

  const remove = (item: TransactionListItem) => deleteWithChoice(item.id, toast);

  // Swipe left / right across the screen for the next / previous month (the arrows still work).
  // Only clearly horizontal swipes count, so scrolling the list is not affected.
  // Page-turn animation: the page follows the finger, and a new month slides in from the side
  // it comes from (swipe or arrows).
  const { width } = useWindowDimensions();
  const pageX = useSharedValue(0);
  const pageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pageX.value }],
    opacity: 1 - Math.min(0.35, Math.abs(pageX.value) / (width * 2)),
  }));
  const monthIndex = month.year * 12 + month.month;
  const previousIndex = useRef(monthIndex);
  useEffect(() => {
    const delta = monthIndex - previousIndex.current;
    previousIndex.current = monthIndex;
    if (delta === 0) return;
    pageX.set(delta > 0 ? width * 0.6 : -width * 0.6);
    pageX.set(withTiming(0, { duration: 220 }));
  }, [monthIndex, pageX, width]);

  const swipeMonth = usePanGesture({
    runOnJS: true,
    enabled: !allMonths,
    activeOffsetX: [-30, 30],
    failOffsetY: [-20, 20],
    onUpdate: (e) => {
      pageX.set(e.translationX * 0.6);
    },
    onDeactivate: (e) => {
      if (Math.abs(e.translationX) < 70) {
        pageX.set(withTiming(0, { duration: 160 }));
        return;
      }
      const step = segment === 'monthly' ? 12 : 1;
      shift(e.translationX < 0 ? step : -step);
    },
  });

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.sm }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}>
        {searchOpen ? (
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              minHeight: 48,
              paddingLeft: 14,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.accent,
              backgroundColor: colors.surface,
            }}>
            <Search size={18} color={colors.textMuted} strokeWidth={2} />
            <TextInput
              autoFocus
              value={filter.query}
              onChangeText={(query) => setFilter({ ...filter, query })}
              placeholder={t('transactions.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('common.search')}
              returnKeyType="search"
              style={{
                flex: 1,
                fontFamily: fontFamily['400'],
                fontSize: 15,
                color: colors.text,
                paddingVertical: 8,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('transactions.closeSearch')}
              onPress={() => {
                setFilter({ ...filter, query: '' });
                setSearchOpen(false);
              }}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <X size={18} color={colors.textMuted} strokeWidth={2.2} />
            </Pressable>
          </View>
        ) : (
          <Text variant="screenTitle" accessibilityRole="header">
            {t('transactions.title')}
          </Text>
        )}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {searchOpen ? null : (
            <IconButton icon={Search} label={t('common.search')} onPress={() => setSearchOpen(true)} />
          )}
          <View>
            <IconButton
              icon={SlidersHorizontal}
              label={filterCount ? `${t('common.filter')} (${filterCount})` : t('common.filter')}
              onPress={() => setFiltersOpen(true)}
            />
            {filterCount ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  minWidth: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text variant="caption" weight="700" color="onAccent" style={{ fontSize: 11 }}>
                  {filterCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
      {allMonths ? (
        <Text variant="captionMedium" color="textSubtle">
          {data.items.length === 1
            ? t('transactions.allMonthsOne')
            : t('transactions.allMonths', { count: data.items.length })}
        </Text>
      ) : (
        <MonthSwitcher
          month={month}
          yearOnly={segment === 'monthly'}
          onShift={shift}
          onSelect={setMonth}
          range={data.range}
        />
      )}
      {activeChips.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {activeChips.map((c) => (
            <Chip
              key={c.key}
              label={`${c.label}  ✕`}
              tone="accent"
              onPress={() => setFilter({ ...filter, ...c.clear })}
            />
          ))}
        </View>
      ) : null}
      <SegmentedControl
        value={segment}
        onChange={setSegment}
        segments={[
          { value: 'list', label: t('transactions.list') },
          { value: 'calendar', label: t('transactions.calendar') },
          { value: 'monthly', label: t('transactions.monthly') },
        ]}
      />
      <SummaryPills
        summary={data.summary}
        activeType={filter.type === 'income' || filter.type === 'expense' ? filter.type : null}
        onToggleType={(type) => setFilter(toggleType(filter, type, data.categoryKind))}
      />
      {data.upcoming.count > 0 && segment !== 'monthly' ? (
        <UpcomingCard
          count={data.upcoming.count}
          expenses={data.upcoming.expenses}
          income={data.upcoming.income}
          onPress={() => router.push('/upcoming')}
        />
      ) : null}
    </View>
  );

  return (
    <GestureDetector gesture={swipeMonth}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + spacing.lg }}>
        <Animated.View style={[{ flex: 1 }, pageStyle]}>
          <FlashList
            ref={listRef}
            data={segment === 'list' || allMonths ? entries : []}
            // Otherwise clearing a filter scrolls to wherever the filtered rows end up.
            maintainVisibleContentPosition={{ disabled: true }}
            keyExtractor={(e) => e.key}
            getItemType={(e) => e.kind}
            ListHeaderComponent={header}
            ListFooterComponent={
              allMonths ? null : segment === 'calendar' ? (
                <CalendarView
                  items={data.items}
                  range={data.range}
                  weekStart={data.weekStart}
                  today={datePart(nowLocal())}
                />
              ) : segment === 'monthly' ? (
                <MonthlyView
                  rows={data.monthRows}
                  current={month}
                  onOpen={(m) => {
                    setMonth(m);
                    setSegment('list');
                  }}
                />
              ) : null
            }
            ListEmptyComponent={
              segment !== 'list' && !allMonths ? null : filtering ? (
                <EmptyState emoji="🔍" text={t('transactions.nothingFound')} />
              ) : (
                <EmptyState
                  emoji="🧾"
                  text={t('transactions.empty')}
                  ctaLabel={t('transactions.emptyCta')}
                  onCta={() => router.push('/transaction/new')}
                />
              )
            }
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingHorizontal: spacing.screenX,
              paddingBottom: sizes.tabBarHeight + insets.bottom + adRoom + spacing.xxxl,
            }}
            renderItem={({ item: entry }) =>
              entry.kind === 'header' ? (
                <DayHeader date={entry.date} income={entry.income} expenses={entry.expenses} />
              ) : (
                <TransactionRow
                  item={entry.item}
                  first={entry.first}
                  last={entry.last}
                  highlighted={entry.item.id === highlightId}
                  onCopy={(item) => router.push({ pathname: '/transaction/copy', params: { id: item.id } })}
                  onDelete={remove}
                  onEdit={(item) => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })}
                />
              )
            }
          />
        </Animated.View>
        <FilterSheet
          visible={filtersOpen}
          filter={filter}
          onChange={setFilter}
          onClose={() => setFiltersOpen(false)}
        />
      </View>
    </GestureDetector>
  );
}
