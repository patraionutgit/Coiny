import { router } from 'expo-router';
import { ArrowLeft, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { dailyAllowance } from '@/domain/budgets';
import { datePart, nowLocal } from '@/domain/dates';
import { formatMoney, parseMoney, spokenMoney, type Bani } from '@/domain/money';
import { daysLeft, inRange, monthRange } from '@/domain/periods';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import {
  budgetStatusFor,
  getBudget,
  listCategoryBudgets,
  removeBudget,
  setBudget,
  type BudgetStatusWithCarry,
} from '@/repositories/budgets';
import { listCategoryTree } from '@/repositories/categories';
import { monthStartOf } from '@/repositories/monthStart';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/charts';
import { SwitchRow } from '@/ui/FormField';
import { IconButton } from '@/ui/IconButton';
import { MonthSwitcher } from '@/ui/MonthSwitcher';
import { Screen } from '@/ui/Screen';
import { SectionHeader } from '@/ui/SectionHeader';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fontFamily, radius, spacing } from '@/ui/tokens';

function useBarColor() {
  const { colors } = useTheme();
  return (b: BudgetStatusWithCarry) =>
    b.status === 'over' ? colors.expense : b.status === 'warning' ? colors.warning : colors.income;
}

/** Remaining or over-budget text, e.g. "Rămași 359,50 lei" / "Depășit cu 49 lei". */
function Remaining({ b }: { b: BudgetStatusWithCarry }) {
  return b.remaining >= 0 ? (
    <Text variant="caption" color="textMuted">
      {t('budgets.left', { amount: formatMoney(b.remaining) })}
    </Text>
  ) : (
    <Text variant="caption" weight="600" color="expenseText">
      {t('budgets.over', { amount: formatMoney(-b.remaining) })}
    </Text>
  );
}

type Editing = { categoryId: string | null; name: string };

/** Amount + rollover editor for one budget, with a delete-budget button. */
function BudgetEditor({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { colors } = useTheme();
  const existing = getBudget(db, editing.categoryId);
  const [text, setText] = useState(existing ? formatMoney(existing.amount, { currency: false }) : '');
  const [rollover, setRollover] = useState(existing?.rollover ?? false);
  const save = () => {
    const amount = parseMoney(text.replace(/\s/g, ''));
    if (amount && amount > 0) setBudget(db, editing.categoryId, amount, rollover);
    onClose();
  };
  return (
    <Sheet visible onClose={onClose} title={t('budgets.editTitle', { name: editing.name })}>
      <View style={{ gap: spacing.md }}>
        <TextInput
          autoFocus
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('budgets.amount')}
          onSubmitEditing={save}
          style={{
            minHeight: 48,
            paddingHorizontal: 14,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            backgroundColor: colors.surface,
            color: colors.text,
            fontFamily: fontFamily['600'],
            fontSize: 18,
          }}
        />
        <SwitchRow
          label={t('budgets.rollover')}
          hint={t('budgets.rolloverHint')}
          value={rollover}
          onChange={setRollover}
        />
        <Pressable
          accessibilityRole="button"
          onPress={save}
          style={{
            minHeight: 50,
            borderRadius: radius.md,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text variant="bodyStrong" color="onAccent">
            {t('budgets.save')}
          </Text>
        </Pressable>
        {existing ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              removeBudget(db, editing.categoryId);
              onClose();
            }}
            style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="bodyStrong" color="expenseText">
              {t('budgets.remove')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Sheet>
  );
}

/** Budgets screen: overall monthly budget and one card per category budget. */
export function BudgetsScreen() {
  const { colors, tileColor } = useTheme();
  const barColor = useBarColor();
  const { month, shift, setMonth } = usePeriod();
  const today = datePart(nowLocal());
  const data = useDbQuery((d) => {
    const range = monthRange(month, monthStartOf(d));
    const tree = listCategoryTree(d, 'expense');
    const categoryBudgets = listCategoryBudgets(d, range, monthStartOf(d));
    const withBudget = new Set(categoryBudgets.map((b) => b.categoryId));
    return {
      range,
      overall: budgetStatusFor(d, range, null, monthStartOf(d)),
      categories: categoryBudgets,
      available: tree.filter((c) => !withBudget.has(c.id)),
    };
  });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [choosing, setChoosing] = useState(false);

  const current = inRange(today, data.range);
  const overall = data.overall;
  const perDay: Bani =
    overall && current ? dailyAllowance(overall.remaining, daysLeft(data.range, today)) : 0;
  const overallName = t('budgets.overallName');

  return (
    <Screen
      header={
        <View style={{ gap: spacing.md, marginBottom: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <IconButton
              icon={ArrowLeft}
              variant="plain"
              label={t('category.back')}
              onPress={() => router.back()}
            />
            <Text variant="screenTitle" accessibilityRole="header">
              {t('budgets.title')}
            </Text>
          </View>
          <MonthSwitcher month={month} onShift={shift} onSelect={setMonth} />
        </View>
      }>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          overall
            ? `${t('home.budget')}: ${spokenMoney(overall.spent)} din ${spokenMoney(overall.budget)}`
            : t('home.setBudget')
        }
        onPress={() => setEditing({ categoryId: null, name: overallName })}>
        <Card style={{ gap: spacing.md }}>
          <Text variant="sectionTitle">{t('home.budget')}</Text>
          {overall ? (
            <>
              <Text variant="bodyMedium" tabular color="textMuted">
                <Text variant="heroAmount" tabular style={{ fontSize: 30 }}>
                  {formatMoney(overall.spent, { currency: false })}
                </Text>
                {` / ${formatMoney(overall.budget)}`}
              </Text>
              <ProgressBar value={overall.ratio} color={barColor(overall)} height={10} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
                <Text variant="caption" color="textMuted">
                  {t('home.budgetUsed', { percent: overall.percent })}
                </Text>
                <Remaining b={overall} />
              </View>
              {perDay > 0 ? (
                <Text variant="bodyMedium" color="accentStrong">
                  {t('budgets.perDay', { amount: formatMoney(perDay) })}
                </Text>
              ) : null}
              {overall.carried > 0 ? (
                <Text variant="caption" color="textMuted">
                  {t('budgets.carried', { amount: formatMoney(overall.carried) })}
                </Text>
              ) : null}
            </>
          ) : (
            <Text variant="caption" color="textMuted">
              {t('home.setBudgetHint')}
            </Text>
          )}
        </Card>
      </Pressable>

      <SectionHeader
        title={t('budgets.byCategory')}
        actionLabel={data.available.length > 0 ? t('budgets.add') : undefined}
        onAction={() => setChoosing(true)}
      />
      {data.categories.length === 0 ? (
        <Text variant="caption" color="textMuted">
          {t('budgets.noneYet')}
        </Text>
      ) : (
        <View style={{ gap: spacing.md }}>
          {data.categories.map((b) => (
            <Pressable
              key={b.categoryId}
              accessibilityRole="button"
              accessibilityLabel={`${b.name}: ${spokenMoney(b.spent)} din ${spokenMoney(b.budget)}`}
              onPress={() => setEditing({ categoryId: b.categoryId, name: b.name })}>
              <Card style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: radius.tile,
                      backgroundColor: tileColor(b.tint, b.color),
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Text style={{ fontSize: 19 }}>{b.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {b.name}
                      </Text>
                      {b.status === 'over' ? (
                        <View
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: radius.pill,
                            backgroundColor: colors.expenseSoft,
                          }}>
                          <Text variant="caption" weight="700" color="expenseText">
                            {t('budgets.overBadge')}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Remaining b={b} />
                  </View>
                  <Text variant="bodyMedium" tabular color="textMuted">
                    <Text variant="bodyStrong" tabular>
                      {formatMoney(b.spent, { currency: false })}
                    </Text>
                    {` / ${formatMoney(b.budget)}`}
                  </Text>
                </View>
                <ProgressBar value={b.ratio} color={barColor(b)} height={8} />
              </Card>
            </Pressable>
          ))}
        </View>
      )}
      {data.available.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setChoosing(true)}
          style={{
            marginTop: spacing.lg,
            minHeight: 52,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            borderColor: colors.grabber,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
          }}>
          <Plus size={18} color={colors.accentStrong} strokeWidth={2.4} />
          <Text variant="bodyStrong" color="accentStrong">
            {t('budgets.new')}
          </Text>
        </Pressable>
      ) : null}

      <Sheet visible={choosing} onClose={() => setChoosing(false)} title={t('budgets.chooseCategory')}>
        <ScrollView style={{ maxHeight: 420 }}>
          {data.available.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => {
                setChoosing(false);
                setEditing({ categoryId: c.id, name: c.name });
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                minHeight: 52,
                paddingHorizontal: spacing.sm,
              }}>
              <Text style={{ fontSize: 20 }}>{c.emoji}</Text>
              <Text variant="bodyStrong">{c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Sheet>
      {editing ? <BudgetEditor editing={editing} onClose={() => setEditing(null)} /> : null}
    </Screen>
  );
}
