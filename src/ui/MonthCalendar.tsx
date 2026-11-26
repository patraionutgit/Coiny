import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { daysInMonth, formatMonthTitle, toLocalDate, weekday, type LocalDate } from '@/domain/dates';
import { addMonths, type MonthKey } from '@/domain/periods';
import { t } from '@/i18n';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTheme } from './theme';
import { spacing } from './tokens';

type Props = {
  month: MonthKey;
  onMonthChange: (month: MonthKey) => void;
  selected: LocalDate | null;
  onSelect: (date: LocalDate) => void;
  today: LocalDate;
  /** Shown with a grey fill (e.g. the original day when copying). */
  marked?: LocalDate | null;
};

const CELL = 44;

/** Monday-first month grid: today has an accent ring, the selected day is filled with the accent. */
export function MonthCalendar({ month, onMonthChange, selected, onSelect, today, marked }: Props) {
  const { colors } = useTheme();
  const first = toLocalDate(month.year, month.month, 1);
  const leading = (weekday(first) + 6) % 7; // Monday = 0
  const count = daysInMonth(month.year, month.month);
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const weekdays = t('calendar.weekdays').split(',');

  return (
    <View style={{ gap: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="bodyStrong" color="textBody">
          {formatMonthTitle(month.year, month.month)}
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            icon={ChevronLeft}
            variant="plain"
            label={t('calendar.prevMonth')}
            onPress={() => onMonthChange(addMonths(month, -1))}
          />
          <IconButton
            icon={ChevronRight}
            variant="plain"
            label={t('calendar.nextMonth')}
            onPress={() => onMonthChange(addMonths(month, 1))}
          />
        </View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {weekdays.map((d) => (
          <Text key={d} variant="caption" color="textMuted" weight="500" align="center" style={{ flex: 1 }}>
            {d}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={{ flexDirection: 'row' }}>
          {week.map((day, i) => {
            if (day === null) return <View key={i} style={{ flex: 1, height: CELL }} />;
            const date = toLocalDate(month.year, month.month, day);
            const isSelected = date === selected;
            const isToday = date === today;
            const isMarked = date === marked;
            return (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${day} ${formatMonthTitle(month.year, month.month)}`}
                  onPress={() => onSelect(date)}
                  style={{
                    width: CELL,
                    height: CELL,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected
                      ? colors.accent
                      : isMarked
                        ? colors.surfaceMuted
                        : 'transparent',
                    borderWidth: isToday && !isSelected ? 2 : 0,
                    borderColor: colors.accent,
                  }}>
                  <Text
                    variant="bodyMedium"
                    tabular
                    weight={isSelected || isToday ? '700' : '500'}
                    color={isSelected ? 'onAccent' : 'text'}>
                    {day}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
