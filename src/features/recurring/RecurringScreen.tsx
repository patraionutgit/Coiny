import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Alert, Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { addDays, datePart, monthShort, nowLocal, parseLocalDate, type LocalDate } from '@/domain/dates';
import { formatMoney, spokenMoney } from '@/domain/money';
import { frequencyLabel } from '@/features/add/repeat';
import { t } from '@/i18n';
import {
  listRecurring,
  monthlyRecurringTotal,
  stopRecurring,
  type RecurringItem,
} from '@/repositories/recurring';
import { AmountText } from '@/ui/AmountText';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

const shortDate = (date: LocalDate) => {
  const { day, month } = parseLocalDate(date);
  return `${day} ${monthShort(month)}`;
};

const signed = (item: RecurringItem) =>
  item.type === 'expense' ? -item.amount : item.type === 'income' ? item.amount : 0;

function Tile({ item }: { item: RecurringItem }) {
  const { tileColor } = useTheme();
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.tile,
        backgroundColor: tileColor(item.tint, item.color),
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontSize: 19 }}>{item.emoji}</Text>
    </View>
  );
}

function Amount({ item }: { item: RecurringItem }) {
  return item.type === 'transfer' ? (
    <Text variant="bodyStrong" tabular color="transferText">
      {formatMoney(item.amount)}
    </Text>
  ) : (
    <AmountText amount={signed(item)} variant="bodyStrong" />
  );
}

/** Recurring transactions screen: monthly cost, the next 30 days, and every active series. */
export function RecurringScreen() {
  const { colors } = useTheme();
  const today = datePart(nowLocal());
  const until = addDays(today, 30);
  const items = useDbQuery((d) => listRecurring(d, today, until));
  const monthly = monthlyRecurringTotal(items);
  const upcoming = items
    .flatMap((item) => item.upcoming.map((at) => ({ item, at })))
    .sort((a, b) => a.at.localeCompare(b.at));

  const confirmStop = (item: RecurringItem) =>
    Alert.alert(t('recurring.stopTitle', { name: item.title }), t('repeat.stopHint'), [
      { text: t('add.keepEditing'), style: 'cancel' },
      { text: t('repeat.stop'), style: 'destructive', onPress: () => stopRecurring(db, item.id) },
    ]);

  return (
    <Screen
      header={
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <IconButton
            icon={ArrowLeft}
            variant="plain"
            label={t('category.back')}
            onPress={() => router.back()}
          />
          <Text variant="screenTitle" accessibilityRole="header">
            {t('recurring.title')}
          </Text>
        </View>
      }>
      {items.length === 0 ? (
        <EmptyState
          emoji="🔁"
          text={t('recurring.empty')}
          ctaLabel={t('home.emptyCta')}
          onCta={() => router.push('/transaction/new')}
        />
      ) : (
        <>
          <View
            accessible
            accessibilityLabel={`${t('recurring.monthly')}: ${spokenMoney(monthly)}`}
            style={{
              backgroundColor: colors.dark,
              borderRadius: radius.cardLg,
              padding: spacing.xl,
              gap: 4,
            }}>
            <Text variant="bodyMedium" style={{ color: 'rgba(255,255,255,0.8)' }}>
              {t('recurring.monthly')}
            </Text>
            <Text variant="heroAmount" tabular color="onDark" numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(monthly)}
            </Text>
            <Text variant="captionMedium" style={{ color: 'rgba(255,255,255,0.75)' }}>
              {items.length === 1
                ? t('recurring.activeOne')
                : t('recurring.activeCount', { count: items.length })}
            </Text>
          </View>

          <SectionHeader title={t('recurring.next30')} />
          {upcoming.length === 0 ? (
            <Text variant="caption" color="textMuted">
              {t('recurring.nothingSoon')}
            </Text>
          ) : (
            <Card padded={false}>
              {upcoming.map(({ item, at }, i) => {
                const { day, month } = parseLocalDate(datePart(at));
                return (
                  <View
                    key={`${item.id}-${at}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      paddingHorizontal: spacing.lg,
                      paddingVertical: spacing.md,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.divider,
                    }}>
                    <View style={{ width: 36, alignItems: 'center' }}>
                      <Text variant="bodyStrong" weight="700" tabular>
                        {day}
                      </Text>
                      <Text variant="caption" color="textMuted">
                        {monthShort(month)}
                      </Text>
                    </View>
                    <Tile item={item} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text variant="caption" color="textMuted" numberOfLines={1}>
                        {`${frequencyLabel(item.frequency)} · ${item.accountName}`}
                      </Text>
                    </View>
                    <Amount item={item} />
                  </View>
                );
              })}
            </Card>
          )}

          <SectionHeader title={t('recurring.all')} />
          <Card padded={false}>
            {items.map((item, i) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityHint={t('repeat.stop')}
                onPress={() => confirmStop(item)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md + 2,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: colors.divider,
                }}>
                <Tile item={item} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text variant="caption" color="textMuted" numberOfLines={2}>
                    {[
                      frequencyLabel(item.frequency),
                      item.installment ? t('repeat.installmentOf', item.installment) : null,
                      t('repeat.nextOn', { date: shortDate(item.nextRunAt) }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <Amount item={item} />
              </Pressable>
            ))}
          </Card>
          <Text variant="caption" color="textMuted" style={{ marginTop: spacing.md }}>
            {t('recurring.tapToStop')}
          </Text>
        </>
      )}
    </Screen>
  );
}
