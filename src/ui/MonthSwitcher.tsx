import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, formatMonthTitle, monthShort, parseLocalDate } from '@/domain/dates';
import { formatMoney, spokenMoney, type Bani } from '@/domain/money';
import type { DateRange, MonthKey } from '@/domain/periods';
import { t } from '@/i18n';

import { IconButton } from './IconButton';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

type Props = {
  month: MonthKey;
  onShift: (delta: number) => void;
  compact?: boolean;
  /** Year mode (monthly view): shows "2026" and the arrows move by a year. */
  yearOnly?: boolean;
  /** When set, tapping the title opens a picker with the 12 months and a year switcher. */
  onSelect?: (month: MonthKey) => void;
  /** The month's days, shown under the title when it is not the calendar month ("29 dec – 17 feb"). */
  range?: DateRange;
  /** Shown in the month picker: each month's result (see MonthPickerSheet). */
  results?: (year: number) => (Bani | null)[];
};

/** "29 dec – 17 feb": first and last day of a month that does not follow the calendar. */
function spanLabel(range: DateRange): string {
  const show = (date: string) => {
    const { day, month } = parseLocalDate(date);
    return `${day} ${monthShort(month)}`;
  };
  return `${show(range.start)} – ${show(addDays(range.end, -1))}`;
}

/** Month picker: year ‹ 2026 › and a 3 × 4 grid of months; tapping one selects it. */
export function MonthPickerSheet({
  visible,
  month,
  onSelect,
  onClose,
  results,
}: {
  visible: boolean;
  month: MonthKey;
  onSelect: (month: MonthKey) => void;
  onClose: () => void;
  /** Each month's result for a year (12 values, null = nothing that month): green +, red −. */
  results?: (year: number) => (Bani | null)[];
}) {
  const { colors } = useTheme();
  const [year, setYear] = useState(month.year);
  const values = results?.(year);
  const rows = [0, 1, 2, 3].map((r) => [1, 2, 3].map((c) => r * 3 + c));
  return (
    <Sheet visible={visible} onClose={onClose} title={t('month.choose')} centered>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton
          icon={ChevronLeft}
          variant="plain"
          label={t('month.prevYear')}
          onPress={() => setYear(year - 1)}
        />
        <Text variant="sectionTitle" accessibilityLiveRegion="polite">
          {String(year)}
        </Text>
        <IconButton
          icon={ChevronRight}
          variant="plain"
          label={t('month.nextYear')}
          onPress={() => setYear(year + 1)}
        />
      </View>
      <View style={{ gap: spacing.sm }}>
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: 'row', gap: spacing.sm }}>
            {row.map((m) => {
              const active = m === month.month && year === month.year;
              const value = values?.[m - 1] ?? null;
              const tone = value === null || value === 0 ? null : value > 0 ? 'income' : 'expense';
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={
                    value === null
                      ? formatMonthTitle(year, m)
                      : `${formatMonthTitle(year, m)}: ${spokenMoney(value)}`
                  }
                  onPress={() => {
                    onSelect({ year, month: m });
                    onClose();
                  }}
                  style={{
                    flex: 1,
                    minHeight: 52,
                    borderRadius: radius.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 4,
                    borderWidth: tone && !active ? 1 : 0,
                    borderColor: tone === 'income' ? colors.income : colors.expense,
                    backgroundColor: active
                      ? colors.accent
                      : tone === 'income'
                        ? colors.incomeSoft
                        : tone === 'expense'
                          ? colors.expenseSoft
                          : colors.surfaceMuted,
                  }}>
                  <Text variant="bodyStrong" color={active ? 'onAccent' : 'text'}>
                    {monthShort(m).charAt(0).toUpperCase() + monthShort(m).slice(1)}
                  </Text>
                  {value !== null ? (
                    <Text
                      variant="caption"
                      weight="700"
                      tabular
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      color={
                        active
                          ? 'onAccent'
                          : tone === 'income'
                            ? 'incomeText'
                            : tone === 'expense'
                              ? 'expenseText'
                              : 'textMuted'
                      }>
                      {formatMoney(Math.round(value / 100) * 100, { sign: 'always' })}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

/** ‹ Noiembrie 2026 › ; with `onSelect`, the title opens the month picker. */
export function MonthSwitcher({ month, onShift, compact, yearOnly, onSelect, range, results }: Props) {
  const { colors } = useTheme();
  const [picking, setPicking] = useState(false);
  const step = yearOnly ? 12 : 1;
  const title = yearOnly ? String(month.year) : formatMonthTitle(month.year, month.month);
  const span = !yearOnly && range && !range.start.endsWith('-01') ? spanLabel(range) : null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: compact ? 'center' : 'space-between',
        gap: compact ? spacing.sm : 0,
        marginBottom: compact ? 0 : spacing.md,
      }}>
      <IconButton
        icon={ChevronLeft}
        variant="plain"
        label={yearOnly ? t('month.prevYear') : t('month.prev')}
        onPress={() => onShift(-step)}
      />
      {onSelect ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}. ${t('month.choose')}`}
          onPress={() => setPicking(true)}
          hitSlop={8}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minHeight: 44,
            paddingHorizontal: spacing.sm,
          }}>
          <View style={{ alignItems: 'center' }}>
            <Text variant="bodyStrong" accessibilityLiveRegion="polite" accessibilityRole="header">
              {title}
            </Text>
            {span ? (
              <Text variant="caption" color="textMuted">
                {span}
              </Text>
            ) : null}
          </View>
          <ChevronDown size={16} color={colors.textMuted} strokeWidth={2.2} />
        </Pressable>
      ) : (
        <Text variant="bodyStrong" accessibilityLiveRegion="polite" accessibilityRole="header">
          {title}
        </Text>
      )}
      <IconButton
        icon={ChevronRight}
        variant="plain"
        label={yearOnly ? t('month.nextYear') : t('month.next')}
        onPress={() => onShift(step)}
      />
      {onSelect && picking ? (
        <MonthPickerSheet
          visible
          month={month}
          onSelect={onSelect}
          onClose={() => setPicking(false)}
          results={results}
        />
      ) : null}
    </View>
  );
}
