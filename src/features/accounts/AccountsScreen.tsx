import { router } from 'expo-router';
import { Ellipsis, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import { parseLocalDate, monthShort } from '@/domain/dates';
import { formatMoney, spokenMoney } from '@/domain/money';
import { t } from '@/i18n';
import { Card } from '@/ui/Card';
import { ProgressBar, Sparkline } from '@/ui/charts';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { loadAccounts, type AccountCardData } from './accountsData';

const shortDate = (d: string) => {
  const { day, month } = parseLocalDate(d);
  return `${day} ${monthShort(month)}`;
};

function NetWorthCard({ data }: { data: ReturnType<typeof loadAccounts> }) {
  const { colors } = useTheme();
  const change = data.change;
  const tile = (label: string, value: number, color: string) => (
    <View
      accessible
      accessibilityLabel={`${label}: ${spokenMoney(value)}`}
      style={{
        flex: 1,
        padding: spacing.md + 2,
        borderRadius: radius.md,
        backgroundColor: 'rgba(255,255,255,0.08)',
        gap: 2,
      }}>
      <Text variant="captionMedium" style={{ color: 'rgba(255,255,255,0.75)' }}>
        {label}
      </Text>
      <Text
        variant="bodyStrong"
        weight="700"
        tabular
        style={{ color }}
        numberOfLines={1}
        adjustsFontSizeToFit>
        {formatMoney(value)}
      </Text>
    </View>
  );
  return (
    <View
      style={{
        backgroundColor: colors.dark,
        borderRadius: radius.cardLg,
        padding: spacing.xl,
        gap: spacing.lg,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View
          style={{ flex: 1 }}
          accessible
          accessibilityLabel={`${t('accounts.netWorth')}: ${spokenMoney(data.worth.net)}`}>
          <Text variant="bodyMedium" style={{ color: 'rgba(255,255,255,0.8)' }}>
            {t('accounts.netWorth')}
          </Text>
          <Text variant="heroAmount" tabular color="onDark" numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(data.worth.net)}
          </Text>
          {change !== null ? (
            <Text variant="captionMedium" weight="600" style={{ color: change >= 0 ? '#47CD89' : '#F97066' }}>
              {t('accounts.change6m', {
                percent: `${change >= 0 ? '+' : '−'}${Math.abs(change).toFixed(1).replace('.', ',')}`,
              })}
            </Text>
          ) : null}
        </View>
        {data.series.length > 1 ? (
          <Sparkline values={data.series} color="#A99CFF" width={96} height={40} />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        {tile(t('accounts.assets'), data.worth.assets, '#47CD89')}
        {tile(t('accounts.liabilities'), data.worth.liabilities, '#FDA29B')}
      </View>
    </View>
  );
}

function AccountCard({ account }: { account: AccountCardData }) {
  const { colors } = useTheme();
  const credit = account.credit;
  const subtitle = credit?.due
    ? t('accounts.due', { date: shortDate(credit.due) })
    : account.goalAmount
      ? t('accounts.goal', { amount: formatMoney(account.goalAmount) })
      : account.isPrimary
        ? t('accounts.updatedToday')
        : null;
  const balanceColor = credit
    ? credit.owed > 0
      ? 'expenseText'
      : 'text'
    : account.balance < 0
      ? 'expenseText'
      : 'text';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${account.name}: ${spokenMoney(credit ? credit.owed : account.balance)}`}
      onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}>
      <Card style={{ gap: spacing.md, opacity: account.hidden ? 0.6 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.tile,
              backgroundColor: colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text style={{ fontSize: 21 }}>{account.emoji}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                {account.name}
              </Text>
              {account.isPrimary ? (
                <View
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 1,
                    borderRadius: 6,
                    backgroundColor: colors.accentSoft2,
                  }}>
                  <Text variant="caption" weight="600" color="accentStrong" style={{ fontSize: 10 }}>
                    {t('accounts.primary')}
                  </Text>
                </View>
              ) : null}
            </View>
            {subtitle ? (
              <Text variant="caption" color="textMuted">
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Text variant="bodyStrong" weight="700" tabular color={balanceColor} style={{ fontSize: 16 }}>
            {formatMoney(credit ? credit.owed : account.balance)}
          </Text>
        </View>
        {credit ? (
          <>
            <ProgressBar value={credit.usage} color={colors.expense} height={6} />
            <View style={{ flexDirection: 'row' }}>
              {[
                [t('accounts.toPay'), credit.toPay],
                [t('accounts.currentBalance'), credit.owed],
                [t('accounts.limit'), account.creditLimit ?? 0],
              ].map(([label, value]) => (
                <View key={String(label)} style={{ flex: 1 }}>
                  <Text variant="caption" color="textMuted">
                    {label}
                  </Text>
                  <Text variant="captionMedium" weight="700" tabular>
                    {formatMoney(Number(value))}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
        {account.goal !== undefined ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <ProgressBar value={account.goal} color={colors.accent} height={6} style={{ flex: 1 }} />
            <Text variant="caption" weight="600" color="accentStrong" tabular>
              {Math.round(account.goal * 100)}%
            </Text>
          </View>
        ) : null}
      </Card>
    </Pressable>
  );
}

/** Accounts screen: net worth card and grouped accounts. */
export function AccountsScreen() {
  const [showHidden, setShowHidden] = useState(false);
  const data = useDbQuery((d) => loadAccounts(d, showHidden));
  const more = () =>
    Alert.alert(t('accounts.more'), undefined, [
      ...(data.hasHidden
        ? [
            {
              text: showHidden ? t('accounts.hideHidden') : t('accounts.showHidden'),
              onPress: () => setShowHidden(!showHidden),
            },
          ]
        : []),
      { text: t('common.settings'), onPress: () => router.push('/settings') },
      { text: t('common.close'), style: 'cancel' as const },
    ]);

  return (
    <Screen
      title={t('accounts.title')}
      actions={
        <>
          <IconButton icon={Plus} label={t('accounts.add')} onPress={() => router.push('/account/new')} />
          <IconButton icon={Ellipsis} label={t('accounts.more')} onPress={more} />
        </>
      }>
      {data.groups.length === 0 ? (
        <EmptyState
          emoji="🏦"
          text={t('accounts.empty')}
          ctaLabel={t('accounts.emptyCta')}
          onCta={() => router.push('/account/new')}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <NetWorthCard data={data} />
          {data.groups.map((g) => (
            <View key={g.key} style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingHorizontal: 2,
                  paddingTop: spacing.sm,
                }}>
                <Text variant="captionMedium" weight="600" color="textSubtle" accessibilityRole="header">
                  {g.name}
                </Text>
                <Text
                  variant="captionMedium"
                  weight="600"
                  tabular
                  color={g.total < 0 ? 'expenseText' : 'textSubtle'}>
                  {formatMoney(g.total)}
                </Text>
              </View>
              {g.accounts.map((a) => (
                <AccountCard key={a.id} account={a} />
              ))}
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
