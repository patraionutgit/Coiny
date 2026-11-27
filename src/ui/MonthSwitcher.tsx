import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatMonthTitle, monthShort } from '@/domain/dates';
import type { MonthKey } from '@/domain/periods';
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
  /** Year mode (Lunar view): shows "2026" and the arrows move by a year. */
  yearOnly?: boolean;
  /** When set, tapping the title opens a picker with the 12 months and a year switcher. */
  onSelect?: (month: MonthKey) => void;
};

/** "Alege luna": year ‹ 2026 › and a 3 × 4 grid of months; tapping one selects it. */
export function MonthPickerSheet({
  visible,
  month,
  onSelect,
  onClose,
}: {
  visible: boolean;
  month: MonthKey;
  onSelect: (month: MonthKey) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [year, setYear] = useState(month.year);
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
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={formatMonthTitle(year, m)}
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
                    backgroundColor: active ? colors.accent : colors.surfaceMuted,
                  }}>
                  <Text variant="bodyStrong" color={active ? 'onAccent' : 'text'}>
                    {monthShort(m).charAt(0).toUpperCase() + monthShort(m).slice(1)}
                  </Text>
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
export function MonthSwitcher({ month, onShift, compact, yearOnly, onSelect }: Props) {
  const { colors } = useTheme();
  const [picking, setPicking] = useState(false);
  const step = yearOnly ? 12 : 1;
  const title = yearOnly ? String(month.year) : formatMonthTitle(month.year, month.month);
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
          <Text variant="bodyStrong" accessibilityLiveRegion="polite" accessibilityRole="header">
            {title}
          </Text>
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
        <MonthPickerSheet visible month={month} onSelect={onSelect} onClose={() => setPicking(false)} />
      ) : null}
    </View>
  );
}
