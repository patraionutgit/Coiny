import { router } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ChevronDown, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { formatMoney, spokenMoney } from '@/domain/money';
import { formatRelative, datePart, monthName, nowLocal } from '@/domain/dates';
import { t } from '@/i18n';
import type { TransactionListItem } from '@/repositories/transactions';
import { rowTitle } from '@/repositories/transactions';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/charts';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, shadows, spacing } from '@/ui/tokens';

import { RowAmount, RowTile } from '../transactions/TransactionRowView';

import type { HomeInsight } from '@/domain/insights';

import type { HomeData } from './homeData';

/**
 * Gradient hero card: the shown month's result (Venituri − Cheltuieli) for the viewed account,
 * its total balance underneath, and the month's tiles. With more than one
 * account, the title opens the account switcher. The tiles open Tranzacții filtered to that
 * side; the rest of the card opens Tranzacții.
 */
export function HeroCard({
  data,
  onSwitchAccount,
  onOpen,
}: {
  data: HomeData;
  onSwitchAccount: () => void;
  onOpen: (side: 'in' | 'out' | null) => void;
}) {
  const canSwitch = data.accounts.length > 1;
  const monthLabel = monthName(data.month.month).toLowerCase();
  const title = data.viewed
    ? t('home.monthBalanceOf', { month: monthLabel, name: data.viewed.name })
    : t('home.monthBalance', { month: monthLabel });
  const { colors } = useTheme();
  const tile = (label: string, amount: number, up: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${spokenMoney(amount)}`}
      onPress={() => onOpen(up ? 'in' : 'out')}
      style={{
        flex: 1,
        padding: spacing.md,
        borderRadius: radius.md,
        backgroundColor: 'rgba(255,255,255,0.14)',
        gap: 4,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            backgroundColor: up ? colors.income : colors.expense,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {up ? (
            <ArrowUpRight size={13} color="#FFFFFF" strokeWidth={2.6} />
          ) : (
            <ArrowDownLeft size={13} color="#FFFFFF" strokeWidth={2.6} />
          )}
        </View>
        <Text variant="captionMedium" style={{ color: 'rgba(255,255,255,0.85)' }}>
          {label}
        </Text>
      </View>
      <Text variant="bodyStrong" weight="700" tabular color="onAccent" numberOfLines={1} adjustsFontSizeToFit>
        {formatMoney(up ? amount : -amount, { sign: 'always' })}
      </Text>
    </Pressable>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('home.openTransactions')}
      onPress={() => onOpen(null)}
      style={[{ borderRadius: radius.cardLg, overflow: 'hidden' }, shadows.hero]}>
      <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
        <Defs>
          <LinearGradient id="hero" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.accent} />
            <Stop offset="1" stopColor={colors.accentGradientEnd} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hero)" />
      </Svg>
      <View style={{ padding: spacing.xl, gap: spacing.lg }}>
        <View>
          <Pressable
            accessibilityRole={canSwitch ? 'button' : undefined}
            accessibilityLabel={`${title}: ${spokenMoney(data.monthBalance)}${canSwitch ? `. ${t('home.chooseAccount')}` : ''}`}
            disabled={!canSwitch}
            onPress={onSwitchAccount}
            hitSlop={8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              alignSelf: 'flex-start',
              minHeight: 28,
            }}>
            <Text variant="bodyMedium" style={{ color: 'rgba(255,255,255,0.85)' }} numberOfLines={1}>
              {title}
            </Text>
            {canSwitch ? <ChevronDown size={18} color="rgba(255,255,255,0.85)" strokeWidth={2.2} /> : null}
          </Pressable>
          <Text
            variant="heroAmount"
            tabular
            color="onAccent"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontSize: 38 }}>
            {formatMoney(data.monthBalance)}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {tile(data.onPrimary ? t('summary.income') : t('home.moneyIn'), data.flows.moneyIn, true)}
          {tile(data.onPrimary ? t('summary.expenses') : t('home.moneyOut'), data.flows.moneyOut, false)}
        </View>
      </View>
    </Pressable>
  );
}

/**
 * "Cheltuit din venituri": the month's income is the budget, expenses use it up. The bar and
 * percentage move with every expense added.
 */
export function SpendingCard({ data }: { data: HomeData }) {
  const { colors } = useTheme();
  const s = data.spending;
  const over = s.left < 0;
  const barColor = over ? colors.expense : s.ratio >= 0.85 ? colors.warning : colors.accent;
  return (
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text variant="sectionTitle">{t('home.spentOfIncome')}</Text>
        <Text variant="bodyMedium" tabular color="textMuted">
          <Text variant="bodyMedium" weight="700" tabular>
            {formatMoney(Math.round(s.spent / 100) * 100, { currency: false })}
          </Text>
          {` / ${formatMoney(Math.round(s.income / 100) * 100)}`}
        </Text>
      </View>
      <ProgressBar value={Number.isFinite(s.ratio) ? s.ratio : 1} color={barColor} height={8} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="captionMedium" weight="800" color={over ? 'expenseText' : 'text'}>
          {s.percent === null ? t('home.noIncome') : t('home.spentPercent', { percent: s.percent })}
        </Text>
        {s.income > 0 ? (
          over ? (
            <Text variant="captionMedium" weight="700" color="expenseText" tabular>
              {t('home.overIncome', { amount: formatMoney(-s.left) })}
            </Text>
          ) : (
            <Text variant="captionMedium" weight="400" color="textMuted">
              <Text variant="captionMedium" weight="700" color="incomeText" tabular>
                {formatMoney(Math.floor(s.left / 100) * 100)}
              </Text>{' '}
              {t('home.leftOfIncome')}
            </Text>
          )
        ) : null}
      </View>
    </Card>
  );
}

/** Three category tiles; the bar and percentage are the share of the month's income. */
export function TopCategories({ data }: { data: HomeData }) {
  const { tileColor } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      {data.top.map((c) => (
        <Pressable
          key={c.categoryId}
          accessibilityRole="button"
          accessibilityLabel={`${c.name}: ${spokenMoney(c.amount)}`}
          onPress={() => router.push({ pathname: '/category/[id]', params: { id: c.categoryId } })}
          style={{ flex: 1 }}>
          <Card style={{ gap: 6, padding: spacing.md + 2 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: tileColor(c.tint, c.color),
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ fontSize: 17 }}>{c.emoji}</Text>
            </View>
            <Text variant="captionMedium" weight="400" color="textMuted" numberOfLines={1}>
              {c.name}
            </Text>
            <Text variant="bodyStrong" weight="700" tabular numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(c.amount)}
            </Text>
            <ProgressBar
              value={c.ofIncome !== null ? c.ofIncome / 100 : c.share}
              color={c.color}
              height={4}
            />
            {c.ofIncome !== null ? (
              <View>
                <Text variant="bodyStrong" weight="800" tabular>
                  {`${c.ofIncome}%`}
                </Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {t('home.ofIncome')}
                </Text>
              </View>
            ) : null}
          </Card>
        </Pressable>
      ))}
    </View>
  );
}

function insightText(i: HomeInsight): string {
  switch (i.kind) {
    case 'pace':
      return t(i.direction === 'less' ? 'insight.paceLess' : 'insight.paceMore', {
        percent: i.percent,
        amount: formatMoney(i.spent),
      });
    case 'category':
      return t(i.direction === 'less' ? 'home.insightLess' : 'home.insightMore', {
        percent: i.percent,
        category: i.name.toLowerCase(),
      });
    case 'categoryNone':
      return t('insight.none', { category: i.name.toLowerCase(), amount: formatMoney(i.previous) });
    case 'saved':
      return t('insight.saved', { percent: i.percent, amount: formatMoney(i.amount) });
    case 'overspent':
      return t('insight.overspent', { amount: formatMoney(i.amount) });
    case 'biggest':
      return t('insight.biggest', { title: i.title, amount: formatMoney(i.amount) });
    case 'daily':
      return t('insight.daily', { amount: formatMoney(i.perDay) });
  }
}

/** Swipeable insight cards (at least three when the month has expenses), with page dots. */
export function InsightsCarousel({ data }: { data: HomeData }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  if (data.insights.length === 0) return null;
  const cardWidth = Math.max(0, width - 28);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: spacing.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + spacing.sm}
        decelerationRate="fast"
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (cardWidth + spacing.sm)))}
        scrollEventThrottle={32}
        contentContainerStyle={{ gap: spacing.sm }}>
        {data.insights.map((insight, i) => {
          const text = insightText(insight);
          return (
            <View
              key={i}
              accessible
              accessibilityLabel={text}
              style={{
                width: cardWidth,
                minHeight: 84,
                flexDirection: 'row',
                gap: spacing.md,
                padding: spacing.lg,
                borderRadius: radius.card,
                backgroundColor: colors.accentSoft2,
              }}>
              <Sparkles size={20} color={colors.accent} strokeWidth={2} />
              <Text variant="body" color="textBody" style={{ flex: 1, lineHeight: 20 }}>
                {text}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      {data.insights.length > 1 ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {data.insights.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === page ? 16 : 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: i === page ? colors.accent : colors.borderStrong,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Last 4 transactions in one card. */
export function RecentCard({ items }: { items: TransactionListItem[] }) {
  const { colors } = useTheme();
  const today = datePart(nowLocal());
  return (
    <Card padded={false}>
      {items.map((item, i) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md + 2,
            borderTopWidth: i === 0 ? 0 : 1,
            borderTopColor: colors.divider,
          }}>
          <RowTile item={item} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {rowTitle(item)}
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {`${item.accountName} · ${formatRelative(item.occurredAt, today)}`}
            </Text>
          </View>
          <RowAmount item={item} />
        </Pressable>
      ))}
    </Card>
  );
}
