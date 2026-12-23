import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { addDays, datePart, formatDayHeader, nowLocal, parseLocalDate, type LocalDate } from '@/domain/dates';
import { t } from '@/i18n';
import { monthOf } from '@/domain/periods';
import { countTransactionAdded } from '@/features/ads/fullScreenAd';
import { usePeriod } from '@/features/period/store';
import { getPrimaryAccount } from '@/repositories/accounts';
import { monthStartOf } from '@/repositories/monthStart';
import { copyTransactionToDate, getTransactionItem } from '@/repositories/transactions';
import { MonthCalendar } from '@/ui/MonthCalendar';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { useHighlight } from './highlight';
import { RowAmount, RowText, RowTile } from './TransactionRowView';

/** Day label with the full Romanian weekday name, e.g. "Vineri, 27 nov". */
const dayLabel = (date: LocalDate) => formatDayHeader(date);

/** Copy to another day: quick chips, a month calendar and a confirm button. */
export function CopySheet({ id }: { id: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const setHighlight = useHighlight((s) => s.set);
  const today = datePart(nowLocal());
  const item = useDbQuery((d) => {
    const primary = getPrimaryAccount(d);
    return getTransactionItem(d, id, { kind: 'overview', perspectiveAccountId: primary?.id ?? '' });
  });
  const originalDay = item ? datePart(item.occurredAt) : today;
  const [selected, setSelected] = useState<LocalDate | null>(null);
  const [month, setMonth] = useState(() => {
    const { year, month: m } = parseLocalDate(originalDay);
    return { year, month: m };
  });

  const choose = (date: LocalDate) => {
    setSelected(date);
    const { year, month: m } = parseLocalDate(date);
    setMonth({ year, month: m });
  };

  const submit = () => {
    if (!selected || !item) return;
    const newId = copyTransactionToDate(db, item.id, selected);
    countTransactionAdded();
    usePeriod.getState().setMonth(monthOf(selected, monthStartOf(db)));
    setHighlight(newId);
    toast({ message: t('copy.done', { day: dayLabel(selected) }) });
    router.dismissTo('/transactions');
  };

  const chips: { label: string; date: LocalDate }[] = [
    { label: t('copy.yesterday'), date: addDays(today, -1) },
    { label: t('copy.today'), date: today },
    { label: t('copy.tomorrow'), date: addDays(today, 1) },
  ];

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityLabel={t('common.close')}
        onPress={() => router.back()}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim }}
      />
      <View
        style={{
          backgroundColor: colors.surface,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + spacing.lg,
          gap: spacing.md,
        }}>
        <View
          style={{
            alignSelf: 'center',
            width: 40,
            height: 5,
            borderRadius: 3,
            backgroundColor: colors.borderStrong,
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="screenTitle" style={{ fontSize: 21 }} accessibilityRole="header">
            {t('copy.title')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={() => router.back()}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <X size={22} color={colors.textBody} strokeWidth={2} />
          </Pressable>
        </View>

        {item ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              padding: spacing.lg,
              borderRadius: radius.card,
              backgroundColor: colors.bg,
            }}>
            <RowTile item={item} />
            <RowText
              item={item}
              subtitle={t('copy.original', {
                when: `${formatDayHeader(originalDay)} · ${item.accountName}`,
              })}
            />
            <RowAmount item={item} />
          </View>
        ) : (
          <Text color="textMuted">{t('copy.missing')}</Text>
        )}

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {chips.map((chip) => {
            const active = chip.date === selected;
            return (
              <Pressable
                key={chip.label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => choose(chip.date)}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: radius.md,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderWidth: active ? 0 : 1.5,
                  borderColor: colors.borderStrong,
                }}>
                <Text variant="bodyStrong" color={active ? 'onAccent' : 'text'}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <MonthCalendar
          month={month}
          onMonthChange={setMonth}
          selected={selected}
          onSelect={choose}
          today={today}
          marked={originalDay}
        />

        <Text variant="captionMedium" weight="400" color="textMuted">
          {t('copy.keeps')}
        </Text>

        <Pressable
          testID="copy-submit"
          accessibilityRole="button"
          accessibilityState={{ disabled: !selected }}
          disabled={!selected || !item}
          onPress={submit}
          style={{
            height: 54,
            borderRadius: radius.md + 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? colors.accent : colors.borderStrong,
          }}>
          <Text weight="700" style={{ fontSize: 16 }} color={selected ? 'onAccent' : 'textMuted'}>
            {selected ? t('copy.submit', { day: dayLabel(selected) }) : t('copy.chooseDay')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
