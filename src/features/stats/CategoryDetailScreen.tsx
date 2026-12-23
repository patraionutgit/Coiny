import { router } from 'expo-router';
import { ArrowLeft, ChevronLeft, ChevronRight, Ellipsis } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, useWindowDimensions, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { percentChange } from '@/domain/budgets';
import {
  addDays,
  datePart,
  formatDayHeader,
  monthName,
  monthShort,
  nowLocal,
  parseLocalDate,
} from '@/domain/dates';
import { formatMoney, formatPlain, parseMoney } from '@/domain/money';
import { addMonths, lastMonths, monthOf, monthRange, shiftRange, type DateRange } from '@/domain/periods';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { getPrimaryAccount } from '@/repositories/accounts';
import { budgetStatusFor, setBudget } from '@/repositories/budgets';
import { getCategory } from '@/repositories/categories';
import { monthStartOf } from '@/repositories/monthStart';
import { kindTotal, monthlyTotals, subcategoryTotals } from '@/repositories/stats';
import { groupByDay, listTransactions, rowTitle } from '@/repositories/transactions';
import { Card } from '@/ui/Card';
import { AreaChart, ProgressBar } from '@/ui/charts';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MonthSwitcher } from '@/ui/MonthSwitcher';
import { PromptSheet } from '@/ui/PromptSheet';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { RowAmount, RowTile } from '../transactions/TransactionRowView';

/** A period other than a month, as chosen in Stats. */
type OtherPeriod = DateRange & { kind: 'week' | 'year' | 'range' };

const shortDate = (date: string) => {
  const { day, month } = parseLocalDate(date);
  return `${day} ${monthShort(month)}`;
};

/** December of the year a range covers. */
const yearEnd = (range: DateRange) => ({ year: parseLocalDate(range.start).year, month: 12 });

/** A year's months without the empty ones still to come, so the line ends at the latest month. */
function yearTrend<T extends { month: { year: number; month: number }; total: number }>(months: T[]): T[] {
  const { year, month } = parseLocalDate(datePart(nowLocal()));
  const isPast = (m: T) => m.month.year < year || (m.month.year === year && m.month.month <= month);
  let end = months.length;
  while (end > 1 && months[end - 1]?.total === 0 && !isPast(months[end - 1] as T)) end--;
  return months.slice(0, end);
}

/**
 * Category drill-down: total, trend, budget, subcategories, transactions. Shows the shared month,
 * or the week, year or custom range it was opened with (`initial`).
 */
export function CategoryDetailScreen({ id, initial }: { id: string; initial?: OtherPeriod }) {
  const { colors, tileColor } = useTheme();
  const { width } = useWindowDimensions();
  const { month, shift } = usePeriod();
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [other, setOther] = useState(initial);
  const isYear = other?.kind === 'year';

  const data = useDbQuery((d) => {
    const category = getCategory(d, id);
    if (!category) return null;
    const monthStart = monthStartOf(d);
    const range = other ?? monthRange(month, monthStart);
    // The month the trend ends with, and whose budget is shown.
    const anchor = other ? monthOf(addDays(other.end, -1), monthStart) : month;
    const kind = category.kind;
    const primary = getPrimaryAccount(d);
    const items = listTransactions(d, {
      range,
      view: { kind: 'overview', perspectiveAccountId: primary?.id ?? '' },
      categoryId: id,
    });
    return {
      category,
      total: kindTotal(d, range, kind, id),
      // A year shows its own calendar months, like the year total in Stats.
      trend: isYear
        ? yearTrend(monthlyTotals(d, lastMonths(yearEnd(range), 12), kind, 1, id))
        : monthlyTotals(d, lastMonths(anchor, 8), kind, monthStart, id),
      budget:
        kind === 'expense'
          ? budgetStatusFor(d, other ? monthRange(anchor, monthStart) : range, id, monthStart)
          : undefined,
      subs: subcategoryTotals(d, range, id),
      days: groupByDay(items),
      count: items.length,
    };
  });

  if (!data) return <Screen title="" />;
  const { category, total, trend, budget, subs, days, count } = data;
  const lastMonth = trend[trend.length - 1] ?? { month, total };
  const prev = trend[trend.length - 2]?.total ?? 0;
  const change = isYear ? null : percentChange(prev, lastMonth.total);
  const prevMonth = addMonths(lastMonth.month, -1);
  const step = (delta: number) =>
    other && setOther({ kind: other.kind, ...shiftRange(other.kind, other, delta) });
  const isExpense = category.kind === 'expense';
  const chartWidth = width - spacing.screenX * 2 - spacing.lg * 2;

  const header = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
      }}>
      <IconButton icon={ArrowLeft} variant="plain" label={t('category.back')} onPress={() => router.back()} />
      {other ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {other.kind !== 'range' ? (
            <IconButton
              icon={ChevronLeft}
              variant="plain"
              label={isYear ? t('month.prevYear') : t('month.prev')}
              onPress={() => step(-1)}
            />
          ) : null}
          <Text variant="bodyStrong" accessibilityLiveRegion="polite" accessibilityRole="header">
            {isYear
              ? String(parseLocalDate(other.start).year)
              : `${shortDate(other.start)} – ${shortDate(addDays(other.end, -1))}`}
          </Text>
          {other.kind !== 'range' ? (
            <IconButton
              icon={ChevronRight}
              variant="plain"
              label={isYear ? t('month.nextYear') : t('month.next')}
              onPress={() => step(1)}
            />
          ) : null}
        </View>
      ) : (
        <MonthSwitcher month={month} onShift={shift} compact />
      )}
      <IconButton
        icon={Ellipsis}
        variant="plain"
        label={t('category.more')}
        onPress={() =>
          Alert.alert(category.name, undefined, [
            ...(isExpense ? [{ text: t('category.setBudget'), onPress: () => setBudgetOpen(true) }] : []),
            { text: t('common.close'), style: 'cancel' as const },
          ])
        }
      />
    </View>
  );

  return (
    <Screen header={header}>
      <View style={{ gap: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              backgroundColor: tileColor(category.tint, category.color),
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontSize: 32 }}>{category.emoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="bodyMedium" color="textSubtle">
              {category.name}
            </Text>
            <Text
              variant="heroAmount"
              tabular
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontSize: 30 }}>
              {formatMoney(total)}
            </Text>
            <Text variant="caption" color="textMuted" tabular>
              {count === 1
                ? t('category.countAvgOne', { avg: formatMoney(total) })
                : t('category.countAvg', { count, avg: formatMoney(count ? Math.round(total / count) : 0) })}
            </Text>
          </View>
        </View>

        <Card style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="sectionTitle">{isYear ? t('category.byMonth') : t('category.last8')}</Text>
            {change !== null ? (
              <Text
                variant="captionMedium"
                weight="800"
                color={change < 0 === isExpense ? 'incomeText' : 'expenseText'}>
                {t('category.vsPrev', {
                  percent: change > 0 ? `+${change}` : `−${Math.abs(change)}`,
                  month: monthShort(prevMonth.month),
                })}
              </Text>
            ) : null}
          </View>
          <View
            style={{
              alignSelf: 'flex-end',
              backgroundColor: colors.dark,
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 6,
            }}>
            <Text variant="caption" color="onDark" style={{ fontSize: 11 }}>
              {monthName(lastMonth.month.month)}
            </Text>
            <Text variant="caption" weight="700" color="onDark" tabular>
              {formatMoney(lastMonth.total)}
            </Text>
          </View>
          <AreaChart
            values={trend.map((m) => m.total)}
            labels={trend.map((m) => monthShort(m.month.month))}
            color={category.color}
            width={chartWidth}
          />
        </Card>

        {isExpense && !other ? (
          budget ? (
            <Pressable accessibilityRole="button" onPress={() => setBudgetOpen(true)}>
              <Card style={{ gap: spacing.md }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="sectionTitle">{t('category.budget')}</Text>
                  <Text variant="bodyMedium" color="textMuted" tabular>
                    <Text variant="bodyMedium" weight="700" tabular>
                      {formatMoney(Math.floor(budget.spent / 100) * 100, { currency: false })}
                    </Text>
                    {` / ${formatMoney(budget.budget)}`}
                  </Text>
                </View>
                <ProgressBar
                  value={budget.ratio}
                  height={8}
                  color={
                    budget.status === 'over'
                      ? colors.expense
                      : budget.status === 'warning'
                        ? colors.warning
                        : category.color
                  }
                />
                <Text
                  variant="captionMedium"
                  weight="400"
                  color={budget.remaining >= 0 ? 'textMuted' : 'expenseText'}>
                  {budget.remaining >= 0
                    ? t('category.budgetLeft', { amount: formatMoney(budget.remaining) })
                    : t('category.budgetOver', { amount: formatMoney(-budget.remaining) })}
                </Text>
              </Card>
            </Pressable>
          ) : null
        ) : null}

        {subs.length > 1 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {subs.map((s) => (
              <View
                key={s.categoryId}
                style={{
                  flexDirection: 'row',
                  gap: 6,
                  paddingHorizontal: spacing.md,
                  minHeight: 32,
                  alignItems: 'center',
                  borderRadius: radius.pill,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.borderStrong,
                }}>
                <Text variant="caption" weight="500" color="textBody">
                  {s.categoryId === id ? category.name : s.name}
                </Text>
                <Text variant="caption" weight="700" tabular>
                  {formatMoney(s.amount)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <Text variant="sectionTitle" color="textSubtle">
            {t('category.transactions')}
          </Text>
          {days.length === 0 ? (
            <EmptyState
              emoji={category.emoji}
              text={other ? t('category.emptyPeriod') : t('category.empty')}
            />
          ) : (
            <Card padded={false}>
              {days.flatMap((day) =>
                day.items.map((item, i) => (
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
                      borderTopWidth: day === days[0] && i === 0 ? 0 : 1,
                      borderTopColor: colors.divider,
                    }}>
                    <RowTile item={item} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {rowTitle(item)}
                      </Text>
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {`${formatDayHeader(day.date)} · ${item.accountName}`}
                      </Text>
                    </View>
                    <RowAmount item={item} />
                  </Pressable>
                )),
              )}
            </Card>
          )}
        </View>

        {isExpense && !budget && !other ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setBudgetOpen(true)}
            style={{
              height: 52,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="bodyStrong" color="accent">
              {t('category.setBudget')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {budgetOpen ? (
        <PromptSheet
          visible
          numeric
          title={t('category.budgetPrompt', { name: category.name })}
          initial={budget ? formatPlain(budget.budget) : ''}
          onSubmit={(text) => {
            const amount = parseMoney(text);
            if (amount && amount > 0) setBudget(db, id, amount);
          }}
          onClose={() => setBudgetOpen(false)}
        />
      ) : null}
    </Screen>
  );
}
