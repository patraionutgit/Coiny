import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { formatMonthTitle } from '@/domain/dates';
import type { MonthKey } from '@/domain/periods';
import { t } from '@/i18n';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { spacing } from './tokens';

type Props = {
  month: MonthKey;
  onShift: (delta: number) => void;
  compact?: boolean;
  /** Year mode (Lunar view): shows "2026" and the arrows move by a year. */
  yearOnly?: boolean;
};

/** ‹ Noiembrie 2026 › */
export function MonthSwitcher({ month, onShift, compact, yearOnly }: Props) {
  const step = yearOnly ? 12 : 1;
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
      <Text variant="bodyStrong" accessibilityLiveRegion="polite" accessibilityRole="header">
        {yearOnly ? String(month.year) : formatMonthTitle(month.year, month.month)}
      </Text>
      <IconButton
        icon={ChevronRight}
        variant="plain"
        label={yearOnly ? t('month.nextYear') : t('month.next')}
        onPress={() => onShift(step)}
      />
    </View>
  );
}
