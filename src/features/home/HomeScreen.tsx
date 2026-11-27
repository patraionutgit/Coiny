import { router } from 'expo-router';
import { ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { datePart, formatMonthTitle, nowLocal } from '@/domain/dates';
import { formatMoney, parseMoney, spokenMoney } from '@/domain/money';
import { lastMonths, monthOf } from '@/domain/periods';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { setBudget } from '@/repositories/budgets';
import { getSettings } from '@/repositories/settings';
import { EmptyState } from '@/ui/EmptyState';
import { PromptSheet } from '@/ui/PromptSheet';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { BudgetCard, HeroCard, InsightCard, RecentCard, TopCategories } from './HomeCards';
import { NO_FILTER } from '@/domain/search';
import { useTxnFilter } from '@/features/transactions/filterStore';

import { loadHome } from './homeData';
import { useHomeAccount } from './store';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Acasă dashboard. */
export function HomeScreen() {
  const { colors } = useTheme();
  const { month, setMonth } = usePeriod();
  const { accountId, setAccountId } = useHomeAccount();
  const data = useDbQuery((d) => loadHome(d, month, accountId));
  const [sheet, setSheet] = useState<'month' | 'budget' | 'account' | null>(null);
  const today = datePart(nowLocal());
  const months = lastMonths(monthOf(today, getSettings(db).monthStartDay), 12).reverse();

  const header = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.lg }}>
      <View style={{ gap: spacing.sm, flex: 1 }}>
        <Text variant="screenTitle" accessibilityRole="header" numberOfLines={1}>
          {data.name ? t('home.greeting', { name: data.name }) : t('home.greetingAnon')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.chooseMonth')}: ${formatMonthTitle(month.year, month.month)}`}
          onPress={() => setSheet('month')}
          style={{
            alignSelf: 'flex-start',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 36,
            paddingHorizontal: spacing.md + 2,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
          }}>
          <Text variant="captionMedium" color="textBody">
            {formatMonthTitle(month.year, month.month)}
          </Text>
          <ChevronDown size={16} color={colors.textBody} strokeWidth={2} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.settings')}
        onPress={() => router.push('/settings')}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.accentSoft2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="bodyMedium" weight="700" color="accentStrong">
          {initials(data.name) || '🙂'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <Screen header={header}>
      <View style={{ gap: spacing.lg }}>
        <HeroCard
          data={data}
          onSwitchAccount={() => setSheet('account')}
          onOpen={(side) => {
            // Primary account: Venituri / Cheltuieli. Another account: its own transactions
            // (Intrări / Ieșiri include transfers, so filter by account rather than type).
            const accountId = data.onPrimary ? null : (data.viewed?.id ?? null);
            const type = !data.onPrimary || side === null ? 'all' : side === 'in' ? 'income' : 'expense';
            useTxnFilter.getState().setFilter({ ...NO_FILTER, type, accountId });
            router.navigate('/transactions');
          }}
        />
        <BudgetCard
          data={data}
          onSetBudget={() => (data.budget ? router.push('/budgets') : setSheet('budget'))}
        />
      </View>
      {data.top.length > 0 ? (
        <>
          <SectionHeader title={t('home.topCategories')} />
          <TopCategories data={data} />
          <View style={{ height: spacing.lg }} />
          <InsightCard data={data} />
          <SectionHeader
            title={t('home.recent')}
            actionLabel={t('home.seeAll')}
            onAction={() =>
              data.onPrimary || !data.viewed
                ? router.navigate('/transactions')
                : router.push({ pathname: '/account/[id]', params: { id: data.viewed.id } })
            }
          />
          {data.recent.length > 0 ? (
            <RecentCard items={data.recent} />
          ) : (
            <Text variant="caption" color="textMuted" style={{ paddingHorizontal: spacing.xs }}>
              {t('home.noRecent')}
            </Text>
          )}
        </>
      ) : (
        <EmptyState
          emoji="🪙"
          text={t('home.empty')}
          ctaLabel={t('home.emptyCta')}
          onCta={() => router.push('/transaction/new')}
        />
      )}

      <Sheet visible={sheet === 'month'} onClose={() => setSheet(null)} title={t('home.chooseMonth')}>
        <ScrollView style={{ maxHeight: 380 }}>
          {months.map((m) => {
            const active = m.year === month.year && m.month === month.month;
            return (
              <Pressable
                key={`${m.year}-${m.month}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setMonth(m);
                  setSheet(null);
                }}
                style={{
                  minHeight: 48,
                  justifyContent: 'center',
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: active ? colors.accentSoft : 'transparent',
                }}>
                <Text variant="bodyStrong" color={active ? 'accentStrong' : 'text'}>
                  {formatMonthTitle(m.year, m.month)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
      <Sheet visible={sheet === 'account'} onClose={() => setSheet(null)} title={t('home.chooseAccount')}>
        <ScrollView style={{ maxHeight: 420 }}>
          {data.accounts.map((a) => {
            const active = a.id === data.viewed?.id;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${a.name}, ${spokenMoney(a.balance)}${a.isPrimary ? `, ${t('accounts.primary')}` : ''}`}
                onPress={() => {
                  setAccountId(a.isPrimary ? null : a.id);
                  setSheet(null);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  minHeight: 56,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: active ? colors.accentSoft : 'transparent',
                }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: `${a.color}22`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontSize: 18 }}>{a.emoji}</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong" color={active ? 'accentStrong' : 'text'} numberOfLines={1}>
                    {a.name}
                  </Text>
                  {a.isPrimary ? (
                    <Text variant="caption" color="textMuted">
                      {t('accounts.primary')}
                    </Text>
                  ) : null}
                </View>
                <Text variant="bodyStrong" tabular color={a.balance < 0 ? 'expense' : 'text'}>
                  {formatMoney(a.balance)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </Sheet>
      {sheet === 'budget' ? (
        <PromptSheet
          visible
          numeric
          title={t('home.budgetPrompt')}
          initial={data.budget ? formatMoney(data.budget.budget, { currency: false }) : ''}
          onSubmit={(text) => {
            const amount = parseMoney(text.replace(/\s/g, ''));
            if (amount && amount > 0) setBudget(db, null, amount);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </Screen>
  );
}
