import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import type { AccountGroupType } from '@/db/schema';
import { formatMoney, parseMoney } from '@/domain/money';
import { useDraft } from '@/features/add/draft';
import { t } from '@/i18n';
import {
  archiveAccount,
  createAccount,
  getAccount,
  listGroups,
  updateAccount,
  type NewAccount,
} from '@/repositories/accounts';
import { FormField, SwitchRow } from '@/ui/FormField';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

const TYPE_EMOJI: Record<AccountGroupType, string> = {
  cash: '💵',
  bank: '🏦',
  credit_card: '💳',
  debit_card: '💳',
  savings: '🐷',
  investment: '📈',
  loan: '🧾',
  other: '👛',
};

const COLORS = ['#6C5CE7', '#12B76A', '#2E90FA', '#F79009', '#DD2590', '#101828'];

/** Integer text or empty → number | null, clamped to [min, max]. */
const dayValue = (text: string) => {
  const n = Number(text);
  return text.trim() && Number.isInteger(n) ? Math.min(31, Math.max(1, n)) : null;
};
const moneyText = (bani: number | null | undefined) =>
  bani ? formatMoney(bani, { currency: false, sign: 'auto' }).replace(/\./g, '') : '';
const toBani = (text: string) => parseMoney(text.replace(/\s/g, '').replace(/\./g, '')) ?? 0;

/** Add (type grid → form) or edit an account, with a live preview card. */
export function AccountFormScreen({
  id,
  selectFor,
}: {
  id?: string;
  /** Opened from the add sheet's account picker: select the new account there. */
  selectFor?: 'account' | 'toAccount';
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const groups = useDbQuery((d) => listGroups(d));
  const existing = id ? getAccount(db, id) : undefined;
  const [groupId, setGroupId] = useState<string | null>(existing?.groupId ?? null);
  const group = groups.find((g) => g.id === groupId);
  const isCredit = group?.type === 'credit_card';
  const isSavings = group?.type === 'savings';

  const [name, setName] = useState(existing?.name ?? '');
  const [emoji, setEmoji] = useState(existing?.emoji ?? '');
  const [color, setColor] = useState(existing?.color ?? COLORS[0]!);
  const [initial, setInitial] = useState(
    existing
      ? moneyText(
          isCreditGroup(groups, existing.groupId) ? -existing.initialBalance : existing.initialBalance,
        )
      : '',
  );
  const [isPrimary, setIsPrimary] = useState(existing?.isPrimary ?? false);
  const [includeInTotals, setIncludeInTotals] = useState(existing?.includeInTotals ?? true);
  const [hidden, setHidden] = useState(existing?.hidden ?? false);
  const [limit, setLimit] = useState(moneyText(existing?.creditLimit));
  const [statementDay, setStatementDay] = useState(
    existing?.statementDay ? String(existing.statementDay) : '',
  );
  const [paymentDay, setPaymentDay] = useState(existing?.paymentDay ? String(existing.paymentDay) : '');
  const [last4, setLast4] = useState(existing?.last4 ?? '');
  const [goal, setGoal] = useState(moneyText(existing?.goalAmount));

  const back = (
    <IconButton icon={ArrowLeft} variant="plain" label={t('category.back')} onPress={() => router.back()} />
  );
  const title = (text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
      {back}
      <Text variant="screenTitle" accessibilityRole="header">
        {text}
      </Text>
    </View>
  );

  if (!group) {
    return (
      <Screen header={title(t('accountForm.newTitle'))}>
        <Text variant="bodyMedium" color="textSubtle" style={{ marginBottom: spacing.md }}>
          {t('accountForm.chooseType')}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {groups.map((g) => (
            <Pressable
              key={g.id}
              accessibilityRole="button"
              onPress={() => {
                setGroupId(g.id);
                if (!emoji) setEmoji(TYPE_EMOJI[g.type]);
              }}
              style={{
                width: '47%',
                minHeight: 96,
                padding: spacing.lg,
                borderRadius: radius.card,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                gap: spacing.sm,
              }}>
              <Text style={{ fontSize: 26 }}>{TYPE_EMOJI[g.type]}</Text>
              <Text variant="bodyStrong">{g.name}</Text>
            </Pressable>
          ))}
        </View>
      </Screen>
    );
  }

  const initialBani = toBani(initial);
  const save = () => {
    if (!name.trim()) {
      toast({ message: t('accountForm.nameRequired') });
      return;
    }
    const input: NewAccount = {
      groupId: group.id,
      name: name.trim(),
      emoji: emoji.trim() || TYPE_EMOJI[group.type],
      color,
      // A credit card's initial value is typed as an amount owed.
      initialBalance: isCredit ? -Math.abs(initialBani) : initialBani,
      // The primary account can only change by making another account primary.
      isPrimary: existing?.isPrimary || isPrimary,
      includeInTotals,
      creditLimit: isCredit ? toBani(limit) || null : null,
      statementDay: isCredit ? dayValue(statementDay) : null,
      paymentDay: isCredit ? dayValue(paymentDay) : null,
      last4: isCredit ? last4.replace(/\D/g, '').slice(-4) || null : null,
      goalAmount: isSavings ? toBani(goal) || null : null,
    };
    if (existing) updateAccount(db, existing.id, { ...input, hidden });
    else {
      const newId = createAccount(db, input);
      if (selectFor === 'toAccount') useDraft.getState().set({ toAccountId: newId });
      else if (selectFor === 'account') useDraft.getState().set({ accountId: newId });
    }
    toast({ message: t('accountForm.saved') });
    router.back();
  };

  const archive = () => {
    if (!existing) return;
    if (existing.isPrimary) {
      toast({ message: t('accountForm.cantArchivePrimary') });
      return;
    }
    Alert.alert(t('accountForm.archive'), t('accountForm.archiveConfirm'), [
      { text: t('add.keepEditing'), style: 'cancel' },
      {
        text: t('accountForm.archive'),
        style: 'destructive',
        onPress: () => {
          archiveAccount(db, existing.id);
          toast({ message: t('accountForm.archived') });
          router.dismissTo('/accounts');
        },
      },
    ]);
  };

  const preview = (
    <View
      style={{ borderRadius: radius.cardLg, padding: spacing.xl, backgroundColor: color, gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 28 }}>{emoji || TYPE_EMOJI[group.type]}</Text>
        {isCredit && last4 ? (
          <Text variant="bodyMedium" color="onAccent" tabular>
            •••• {last4.slice(-4)}
          </Text>
        ) : null}
      </View>
      <Text variant="sectionTitle" color="onAccent" numberOfLines={1}>
        {name || t('accountForm.namePlaceholder')}
      </Text>
      <Text variant="heroAmount" color="onAccent" tabular style={{ fontSize: 26 }}>
        {formatMoney(isCredit ? -Math.abs(initialBani) : initialBani)}
      </Text>
      <Text variant="caption" style={{ color: 'rgba(255,255,255,0.8)' }}>
        {group.name}
      </Text>
    </View>
  );

  return (
    <Screen header={title(existing ? t('accountForm.editTitle') : group.name)}>
      <View style={{ gap: spacing.lg }}>
        {preview}
        <FormField
          label={t('accountForm.name')}
          value={name}
          onChangeText={setName}
          placeholder={t('accountForm.namePlaceholder')}
          maxLength={40}
        />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ width: 96 }}>
            <FormField
              label={t('accountForm.emoji')}
              value={emoji}
              onChangeText={(v) => setEmoji([...v].slice(-2).join(''))}
            />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text variant="captionMedium" color="textSubtle">
              {t('accountForm.color')}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, minHeight: 48, alignItems: 'center' }}>
              {COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: c === color }}
                  accessibilityLabel={c}
                  onPress={() => setColor(c)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    backgroundColor: c,
                    borderWidth: c === color ? 3 : 0,
                    borderColor: colors.borderStrong,
                  }}
                />
              ))}
            </View>
          </View>
        </View>
        <FormField
          label={isCredit ? t('accountForm.initialOwed') : t('accountForm.initialBalance')}
          value={initial}
          onChangeText={setInitial}
          keyboardType="numbers-and-punctuation"
          placeholder="0"
        />
        {isCredit ? (
          <>
            <FormField
              label={t('accountForm.limit')}
              value={limit}
              onChangeText={setLimit}
              keyboardType="decimal-pad"
            />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <FormField
                  label={t('accountForm.statementDay')}
                  value={statementDay}
                  onChangeText={setStatementDay}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label={t('accountForm.paymentDay')}
                  value={paymentDay}
                  onChangeText={setPaymentDay}
                  keyboardType="number-pad"
                  maxLength={2}
                />
              </View>
            </View>
            <FormField
              label={t('accountForm.last4')}
              value={last4}
              onChangeText={setLast4}
              keyboardType="number-pad"
              maxLength={4}
            />
          </>
        ) : null}
        {isSavings ? (
          <FormField
            label={t('accountForm.goal')}
            value={goal}
            onChangeText={setGoal}
            keyboardType="decimal-pad"
          />
        ) : null}
        <View>
          <SwitchRow
            label={t('accountForm.primary')}
            hint={t('accountForm.primaryHint')}
            value={isPrimary}
            onChange={setIsPrimary}
          />
          <SwitchRow
            label={t('accountForm.includeInTotals')}
            value={includeInTotals}
            onChange={setIncludeInTotals}
          />
          {existing ? (
            <SwitchRow label={t('accountForm.hidden')} value={hidden} onChange={setHidden} />
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={save}
          style={{
            height: 54,
            borderRadius: radius.md,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text weight="700" style={{ fontSize: 16 }} color="onAccent">
            {existing ? t('accountForm.save') : t('accountForm.create')}
          </Text>
        </Pressable>
        {existing ? (
          <Pressable
            accessibilityRole="button"
            onPress={archive}
            style={{ alignItems: 'center', padding: spacing.md }}>
            <Text variant="bodyStrong" color="expenseText">
              {t('accountForm.archive')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Screen>
  );
}

function isCreditGroup(groups: { id: string; type: AccountGroupType }[], groupId: string) {
  return groups.find((g) => g.id === groupId)?.type === 'credit_card';
}
