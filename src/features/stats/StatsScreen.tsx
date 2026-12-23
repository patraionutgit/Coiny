import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import {
  addDays,
  datePart,
  formatMonthTitle,
  monthShort,
  nowLocal,
  parseLocalDate,
  type LocalDate,
} from '@/domain/dates';
import { percentChange } from '@/domain/budgets';
import { formatMoney, spokenMoney } from '@/domain/money';
import {
  addMonths,
  lastMonths,
  monthRange,
  weekRange,
  yearRange,
  type DateRange,
  type PeriodKind,
} from '@/domain/periods';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { getSettings } from '@/repositories/settings';
import { monthStartOf } from '@/repositories/monthStart';
import { categoryTotals, monthlyTotals } from '@/repositories/stats';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { MiniBars, ProgressBar } from '@/ui/charts';
import { LabeledDonut } from '@/ui/LabeledDonut';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MonthCalendar } from '@/ui/MonthCalendar';
import { Screen } from '@/ui/Screen';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

type Kind = 'expense' | 'income';

const shortDate = (d: LocalDate) => {
  const { day, month } = parseLocalDate(d);
  return `${day} ${monthShort(month)}`;
};

/** Stats screen: period chips, expense/income toggle, donut, category list, change vs last month. */
export function StatsScreen() {
  const { tileColor } = useTheme();
  const { month, shift } = usePeriod();
  const today = datePart(nowLocal());
  const [period, setPeriod] = useState<PeriodKind>('month');
  const [kind, setKind] = useState<Kind>('expense');
  const [anchor, setAnchor] = useState<LocalDate>(today);
  const [custom, setCustom] = useState<DateRange>({ start: addDays(today, -29), end: addDays(today, 1) });
  const [rangeOpen, setRangeOpen] = useState(false);

  const settings = useDbQuery((d) => getSettings(d));
  const monthStart = useDbQuery((d) => monthStartOf(d));
  const range: DateRange =
    period === 'month'
      ? monthRange(month, monthStart)
      : period === 'week'
        ? weekRange(anchor, settings.weekStart)
        : period === 'year'
          ? yearRange(parseLocalDate(anchor).year)
          : custom;
  const title =
    period === 'month'
      ? formatMonthTitle(month.year, month.month)
      : period === 'year'
        ? String(parseLocalDate(anchor).year)
        : `${shortDate(range.start)} – ${shortDate(addDays(range.end, -1))}`;

  const totals = useDbQuery((d) => categoryTotals(d, range, kind));
  const total = totals.reduce((s, c) => s + c.amount, 0);
  const bars = useDbQuery((d) => monthlyTotals(d, lastMonths(month, 6), 'expense', monthStart));
  const prev = bars[bars.length - 2]?.total ?? 0;
  const cur = bars[bars.length - 1]?.total ?? 0;
  const change = percentChange(prev, cur);

  const step = (delta: number) => {
    if (period === 'month') shift(delta);
    else if (period === 'week') setAnchor(addDays(anchor, delta * 7));
    else if (period === 'year') {
      const { year } = parseLocalDate(anchor);
      setAnchor(`${year + delta}-06-15`);
    }
  };

  return (
    <Screen title={t('stats.title')}>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {(['week', 'month', 'year', 'range'] as const).map((p) => (
            <Chip
              key={p}
              label={t(`stats.${p}`)}
              selected={period === p}
              onPress={() => {
                setPeriod(p);
                if (p === 'range') setRangeOpen(true);
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {period !== 'range' ? (
            <IconButton icon={ChevronLeft} variant="plain" label={t('month.prev')} onPress={() => step(-1)} />
          ) : (
            <View style={{ width: 44 }} />
          )}
          <Pressable disabled={period !== 'range'} onPress={() => setRangeOpen(true)}>
            <Text variant="bodyStrong" accessibilityRole="header">
              {title}
            </Text>
          </Pressable>
          {period !== 'range' ? (
            <IconButton icon={ChevronRight} variant="plain" label={t('month.next')} onPress={() => step(1)} />
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
        <SegmentedControl
          value={kind}
          onChange={setKind}
          segments={[
            { value: 'expense', label: t('summary.expenses'), activeColor: 'expenseText' },
            { value: 'income', label: t('summary.income'), activeColor: 'incomeText' },
          ]}
        />

        {totals.length === 0 ? (
          <EmptyState emoji="📊" text={t('stats.empty')} />
        ) : (
          <Card style={{ gap: spacing.lg }}>
            <View style={{ alignItems: 'center' }}>
              <LabeledDonut
                segments={totals.map((c) => ({
                  value: c.amount,
                  color: c.color,
                  label: c.emoji,
                  percent: c.percent,
                }))}>
                <Text variant="caption" color="textMuted">
                  {kind === 'expense' ? t('summary.expenses') : t('summary.income')}
                </Text>
                <Text
                  variant="sectionTitle"
                  weight="800"
                  tabular
                  style={{ fontSize: 17 }}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  accessibilityLabel={spokenMoney(total)}>
                  {formatMoney(total)}
                </Text>
              </LabeledDonut>
            </View>
            {totals.map((c) => (
              <Pressable
                key={c.categoryId}
                accessibilityRole="button"
                accessibilityLabel={`${c.name}: ${spokenMoney(c.amount)}, ${c.percent}%`}
                onPress={() =>
                  router.push({
                    pathname: '/category/[id]',
                    // The category opens on the same period (a month is shared through usePeriod).
                    params:
                      period === 'month'
                        ? { id: c.categoryId }
                        : { id: c.categoryId, period, start: range.start, end: range.end },
                  })
                }
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: radius.tile,
                    backgroundColor: tileColor(c.tint, c.color),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontSize: 19 }}>{c.emoji}</Text>
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                      {c.name}
                    </Text>
                    <Text variant="bodyStrong" weight="700" tabular>
                      {formatMoney(c.amount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <ProgressBar value={c.percent / 100} color={c.color} height={5} style={{ flex: 1 }} />
                    <Text
                      variant="caption"
                      weight="800"
                      color="text"
                      tabular
                      style={{ width: 38, textAlign: 'right' }}>
                      {c.percent}%
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </Card>
        )}

        {period === 'month' && kind === 'expense' && change !== null ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ gap: 4 }}>
              <Text variant="captionMedium" color="textMuted">
                {t('stats.vsLastMonth')}
              </Text>
              <Text
                weight="800"
                tabular
                style={{ fontSize: 24 }}
                color={change > 0 ? 'expenseText' : 'incomeText'}>
                {change > 0 ? `+${change}%` : `−${Math.abs(change)}%`}
              </Text>
              <Text variant="caption" color="textMuted" tabular>
                {`${formatMoney(Math.round(prev / 100) * 100)} → ${formatMoney(Math.round(cur / 100) * 100)}`}
              </Text>
            </View>
            <MiniBars values={bars.map((b) => b.total)} />
          </Card>
        ) : null}
      </View>

      {rangeOpen ? (
        <RangeSheet
          initial={custom}
          today={today}
          onApply={(r) => setCustom(r)}
          onClose={() => setRangeOpen(false)}
        />
      ) : null}
    </Screen>
  );
}

/** Pick a custom date range: first tap = start, second tap = end. */
function RangeSheet({
  initial,
  today,
  onApply,
  onClose,
}: {
  initial: DateRange;
  today: LocalDate;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [start, setStart] = useState<LocalDate | null>(initial.start);
  const [end, setEnd] = useState<LocalDate | null>(addDays(initial.end, -1));
  const [shown, setShown] = useState(() => {
    const { year, month } = parseLocalDate(today);
    return { year, month };
  });
  const pick = (d: LocalDate) => {
    if (!start || end) {
      setStart(d);
      setEnd(null);
    } else if (d < start) {
      setEnd(start);
      setStart(d);
    } else setEnd(d);
  };
  return (
    <Sheet visible onClose={onClose} title={t('stats.rangeTitle')}>
      <Text variant="caption" color="textMuted">
        {start && end ? `${shortDate(start)} – ${shortDate(end)}` : t('stats.rangeStart')}
      </Text>
      <MonthCalendar
        month={shown}
        onMonthChange={(m) => setShown(addMonths(m, 0))}
        selected={end ?? start}
        marked={end ? start : null}
        today={today}
        onSelect={pick}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!start || !end}
        onPress={() => {
          if (start && end) onApply({ start, end: addDays(end, 1) });
          onClose();
        }}
        style={{
          height: 50,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: start && end ? colors.accent : colors.borderStrong,
        }}>
        <Text variant="bodyStrong" color={start && end ? 'onAccent' : 'textMuted'}>
          {t('stats.rangeApply')}
        </Text>
      </Pressable>
    </Sheet>
  );
}
