import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { calendarWeeks, compactLei, dayTotals } from '@/domain/calendar';
import { datePart, formatDayHeader, parseLocalDate, type LocalDate } from '@/domain/dates';
import { formatMoney, spokenMoney } from '@/domain/money';
import type { DateRange } from '@/domain/periods';
import { t, tList } from '@/i18n';
import { rowTitle, type TransactionListItem } from '@/repositories/transactions';
import { Card } from '@/ui/Card';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { rowSubtitle } from './subtitle';
import { RowAmount, RowTile } from './TransactionRowView';

type Props = {
  items: readonly TransactionListItem[];
  range: DateRange;
  weekStart: number;
  today: LocalDate;
};

/** Calendar: month grid with each day's spending (heat-mapped) and income; tap a day for its list. */
export function CalendarView({ items, range, weekStart, today }: Props) {
  const { colors } = useTheme();
  const [selected, setSelected] = useState<LocalDate | null>(null);
  const weeks = calendarWeeks(range, weekStart);
  const totals = dayTotals(items);
  const maxExpense = Math.max(1, ...[...totals.values()].map((d) => d.expenses));
  // Monday-first initials from the UI language; rotated for Sunday-first weeks.
  const mondayFirst = tList('calendar.weekdays');
  const initials = weekStart === 0 ? [mondayFirst[6] ?? '', ...mondayFirst.slice(0, 6)] : mondayFirst;
  const dayItems = selected ? items.filter((i) => datePart(i.occurredAt) === selected) : [];
  const dayNet = dayItems.reduce((s, i) => s + (i.effect.countsInTotal ? i.effect.signed : 0), 0);

  return (
    <Card style={{ paddingHorizontal: spacing.sm, gap: 4 }}>
      <View style={{ flexDirection: 'row' }}>
        {initials.map((d) => (
          <Text
            key={d}
            variant="caption"
            weight="600"
            color="textMuted"
            style={{ flex: 1, textAlign: 'center' }}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={{ flexDirection: 'row', gap: 4 }}>
          {week.map((date, i) => {
            if (!date) return <View key={i} style={{ flex: 1 }} />;
            const total = totals.get(date);
            const heat = total ? 0.1 + 0.45 * (total.expenses / maxExpense) : 0;
            const isToday = date === today;
            const label = [
              formatDayHeader(date),
              total?.expenses ? `${t('summary.expenses')} ${spokenMoney(total.expenses)}` : null,
              total?.income ? `${t('summary.income')} ${spokenMoney(total.income)}` : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isToday }}
                onPress={() => setSelected(date)}
                style={{
                  flex: 1,
                  minHeight: 56,
                  borderRadius: radius.sm,
                  paddingVertical: 4,
                  alignItems: 'center',
                  gap: 1,
                  borderWidth: isToday ? 2 : 0,
                  borderColor: colors.accent,
                  backgroundColor:
                    total && total.expenses > 0
                      ? `${colors.expense}${Math.round(heat * 255)
                          .toString(16)
                          .padStart(2, '0')}`
                      : 'transparent',
                }}>
                <Text
                  variant="captionMedium"
                  weight={isToday ? '700' : '500'}
                  color={isToday ? 'accentStrong' : 'text'}>
                  {parseLocalDate(date).day}
                </Text>
                {total?.expenses ? (
                  <Text
                    variant="caption"
                    tabular
                    color={heat > 0.35 ? 'text' : 'expenseText'}
                    style={{ fontSize: 10 }}
                    numberOfLines={1}>
                    {`−${compactLei(total.expenses)}`}
                  </Text>
                ) : null}
                {total?.income ? (
                  <Text
                    variant="caption"
                    tabular
                    color="incomeText"
                    style={{ fontSize: 10 }}
                    numberOfLines={1}>
                    {`+${compactLei(total.income)}`}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      <Sheet
        visible={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? formatDayHeader(selected) : ''}>
        {dayItems.length === 0 ? (
          <Text color="textMuted">{t('calendar.emptyDay')}</Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            <Text variant="captionMedium" color="textSubtle">
              {t('calendar.dayTotal', { amount: formatMoney(dayNet, { sign: 'auto' }) })}
            </Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {dayItems.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setSelected(null);
                    router.push({ pathname: '/transaction/[id]', params: { id: item.id } });
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    paddingVertical: spacing.sm,
                  }}>
                  <RowTile item={item} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {rowTitle(item)}
                    </Text>
                    <Text variant="caption" color="textMuted" numberOfLines={1}>
                      {rowSubtitle(item)}
                    </Text>
                  </View>
                  <RowAmount item={item} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </Sheet>
    </Card>
  );
}
