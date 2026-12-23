import { router, usePreventRemove } from 'expo-router';
import { CalendarDays, Copy, RefreshCw, Star, Trash2, X } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDbQuery, db } from '@/db/DatabaseProvider';
import { datePart, formatRelative, nowLocal } from '@/domain/dates';
import type { TransactionType } from '@/domain/transfers';
import { t } from '@/i18n';
import {
  getPrimaryAccount,
  listAccountsWithBalances,
  type AccountWithBalance,
} from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import { getSettings, setSetting } from '@/repositories/settings';
import { createTransaction, getTransaction, updateTransaction } from '@/repositories/transactions';
import { addFavorite, favoriteForTransaction, listFavorites, removeFavorite } from '@/repositories/favorites';
import { createRecurring } from '@/repositories/recurring';
import { getVendor, suggestVendors } from '@/repositories/vendors';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { AmountDisplay, type AmountDisplayHandle } from './AmountDisplay';
import { categoryLabel, CategoryField, CategoryPicker } from './CategoryPicker';
import { bankText, hasExtraInput, useDraft } from './draft';
import { FieldPill, NoteField, VendorField } from './fields';
import { Keypad } from './Keypad';
import { AccountPickerSheet, DateTimeSheet } from './pickers';
import {
  countTransactionAdded,
  prepareFullScreenAd,
  showFullScreenAdIfDue,
} from '@/features/ads/fullScreenAd';
import { deleteWithChoice } from '@/features/transactions/deleteFlow';

import { FavoritesRow, favoriteToDraft } from './favorites';
import { RepeatSheet, repeatLabel, SeriesSheet, frequencyLabel } from './repeat';
import { checkDraft, savedMessage } from './save';
import { balanceAfterHint, TransferFields } from './TransferBody';
import { TypeTabs } from './TypeTabs';

type Props = { editingId?: string; initialType?: TransactionType };
type Overlay = 'account' | 'toAccount' | 'date' | 'repeat' | null;

/** Transfers start from the primary current account into savings (or another account). */
function defaultTransferAccounts(accounts: readonly AccountWithBalance[]) {
  const from = accounts.find((a) => a.isPrimary) ?? accounts[0];
  const to =
    accounts.find((a) => a.id !== from?.id && a.groupType === 'savings') ??
    accounts.find((a) => a.id !== from?.id);
  return { accountId: from?.id ?? null, toAccountId: to?.id ?? null };
}

/** Loads the draft for a new or existing transaction once. */
function useInitDraft(editingId: string | undefined, initialType: TransactionType) {
  const [sessionId] = useState(() => `${Date.now()}-${Math.random()}`);
  // Ready by the time the transaction is saved, if an ad is due then.
  useEffect(() => prepareFullScreenAd(), []);

  // Fills the shared draft store before the sheet paints.
  useLayoutEffect(() => {
    const reset = useDraft.getState().reset;
    const existing = editingId ? getTransaction(db, editingId) : undefined;
    if (existing) {
      reset({
        sessionId,
        editingId: existing.id,
        type: existing.type,
        expr: bankText(existing.amount),
        categoryId: existing.categoryId,
        accountId: existing.accountId,
        toAccountId: existing.toAccountId,
        fee: existing.fee,
        occurredAt: existing.occurredAt,
        vendor: existing.vendorId ? (getVendor(db, existing.vendorId)?.name ?? '') : '',
        note: existing.note ?? '',
        recurringRuleId: existing.recurringRuleId,
      });
    } else {
      const accounts = listAccountsWithBalances(db);
      const last = getSettings(db).lastUsedAccountId;
      const primary = getPrimaryAccount(db);
      const accountId = accounts.find((a) => a.id === last)?.id ?? primary?.id ?? accounts[0]?.id ?? null;
      const transfer = defaultTransferAccounts(accounts);
      reset({
        sessionId,
        type: initialType,
        accountId: initialType === 'transfer' ? transfer.accountId : accountId,
        toAccountId: transfer.toAccountId,
        occurredAt: nowLocal(),
      });
    }
  }, [sessionId, editingId, initialType]);
  return useDraft((s) => s.sessionId === sessionId);
}

/** Full-height Add / Edit transaction sheet (expense, income and transfer). */
export function TransactionSheet({ editingId, initialType = 'expense' }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const ready = useInitDraft(editingId, initialType);
  const draft = useDraft();
  const amountRef = useRef<AmountDisplayHandle>(null);
  const vendorRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [error, setError] = useState<string | null>(null);

  const isTransfer = draft.type === 'transfer';
  const kind = draft.type === 'income' ? 'income' : 'expense';
  const accounts = useDbQuery((d) => listAccountsWithBalances(d));
  const tree = useDbQuery((d) => listCategoryTree(d, kind));
  const vendorQuery = draft.vendor;
  const vendorCategory = draft.categoryId;
  const suggestions = useDbQuery((d) => suggestVendors(d, vendorQuery, vendorCategory));
  const favorites = useDbQuery((d) => listFavorites(d));
  const draftEditingId = draft.editingId;
  const starred = useDbQuery((d) => (draftEditingId ? favoriteForTransaction(d, draftEditingId) : undefined));

  // Ask before discarding anything more than an amount (Android back, X, scrim).
  const [allowLeave, setAllowLeave] = useState(false);
  const guard = ready && !allowLeave && !draft.editingId && hasExtraInput(draft);
  usePreventRemove(guard, ({ repeat }) => {
    Alert.alert(t('add.discardTitle'), t('add.discardMessage'), [
      { text: t('add.keepEditing'), style: 'cancel' },
      {
        text: t('add.discard'),
        style: 'destructive',
        onPress: () => {
          setAllowLeave(true);
          repeat();
        },
      },
    ]);
  });

  if (!ready) return null;

  const typeColor = isTransfer
    ? colors.transferText
    : draft.type === 'income'
      ? colors.incomeText
      : colors.expenseText;
  const account = accounts.find((a) => a.id === draft.accountId);
  const dateLabel = formatRelative(draft.occurredAt, datePart(nowLocal()));

  // New transactions choose a repetition; an existing one shows its series (if any).
  const repeatPill =
    draft.editingId && !draft.recurringRuleId ? null : (
      <FieldPill
        icon={
          <RefreshCw size={16} color={draft.repeat ? colors.accentStrong : colors.textBody} strokeWidth={2} />
        }
        label={draft.editingId ? t('add.repeatTitle') : repeatLabel(draft.repeat, draft.installments)}
        onPress={() => setOverlay('repeat')}
      />
    );

  /** ⭐ on an existing transaction: saves what the form shows as a favourite (or removes it). */
  const toggleFavorite = () => {
    if (starred) {
      removeFavorite(db, starred.id);
      return;
    }
    const check = checkDraft(draft);
    if (!check.ok) return;
    const i = check.input;
    const label =
      i.type === 'transfer'
        ? `${accounts.find((a) => a.id === i.accountId)?.name ?? ''} → ${accounts.find((a) => a.id === i.toAccountId)?.name ?? ''}`
        : (i.vendorName ?? i.note ?? categoryLabel(tree, draft.categoryId)?.text ?? '');
    addFavorite(db, {
      sourceId: draft.editingId,
      label,
      type: i.type,
      amount: i.amount,
      accountId: i.accountId,
      toAccountId: i.toAccountId ?? null,
      fee: i.fee ?? 0,
      categoryId: i.categoryId ?? null,
      vendor: i.vendorName ?? '',
      note: i.note ?? '',
    });
    toast({ message: t('favorites.addedToast') });
  };

  const close = () => router.back();
  /** Closes after a save/delete without the discard prompt. */
  const leave = () => {
    setAllowLeave(true);
    setTimeout(() => router.back(), 0);
  };

  const save = (more: boolean) => {
    const check = checkDraft(draft);
    if (!check.ok) {
      if (check.reason === 'amount') {
        amountRef.current?.shake();
        setError(t('add.enterAmount'));
        setPickerOpen(false);
      } else if (check.reason === 'category') {
        Keyboard.dismiss();
        setPickerOpen(true);
      } else if (check.reason === 'sameAccount') {
        setError(t('transfer.sameAccount'));
      } else {
        setError(t('transfer.needAccounts'));
      }
      return;
    }
    try {
      const adding = !draft.editingId;
      if (draft.editingId) updateTransaction(db, draft.editingId, check.input);
      else if (draft.repeat)
        createRecurring(db, check.input, draft.repeat, draft.installments, datePart(nowLocal()));
      else createTransaction(db, check.input);
      setSetting(db, 'lastUsedAccountId', check.input.accountId);
      if (adding) countTransactionAdded();
    } catch (e) {
      console.error('Saving transaction failed', e);
      toast({ message: t('add.saveFailed') });
      return;
    }
    const repeated =
      !draft.editingId && draft.repeat
        ? t('repeat.saved', { frequency: frequencyLabel(draft.repeat).toLowerCase() })
        : null;
    toast({
      message: [
        savedMessage(check.input, categoryLabel(tree, draft.categoryId)?.text ?? null, !!draft.editingId),
        repeated,
      ]
        .filter(Boolean)
        .join(' · '),
    });
    if (more && !draft.editingId) {
      draft.clearForNext();
      setError(null);
      setPickerOpen(false);
      prepareFullScreenAd();
    } else {
      leave();
      if (!draft.editingId) showFullScreenAdIfDue();
    }
  };

  const remove = () => {
    if (!draft.editingId) return;
    deleteWithChoice(draft.editingId, toast, leave);
  };

  const bottomHeight = 300;

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end' }}>
      <Pressable
        accessibilityLabel={t('common.close')}
        onPress={close}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim }}
      />
      <View
        style={{
          flex: 1,
          marginTop: insets.top + 8,
          backgroundColor: colors.bg,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingTop: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
          gap: spacing.md,
        }}>
        <View
          style={{
            alignSelf: 'center',
            width: 40,
            height: 5,
            borderRadius: 3,
            backgroundColor: colors.grabber,
          }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={close}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <X size={22} color={colors.textBody} strokeWidth={2} />
          </Pressable>
          <TypeTabs
            value={draft.type}
            onChange={(type) => {
              draft.setType(type);
              if (type === 'transfer') draft.set(defaultTransferAccounts(accounts));
              setPickerOpen(false);
              setError(null);
            }}
          />
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {draft.editingId ? null : (
            <FavoritesRow
              favorites={favorites}
              onApply={(f) => {
                draft.set(favoriteToDraft(f));
                setPickerOpen(false);
                setError(null);
              }}
            />
          )}
          {isTransfer ? (
            <>
              <TransferFields
                accounts={accounts}
                dateLabel={dateLabel}
                onPickFrom={() => setOverlay('account')}
                onPickTo={() => setOverlay('toAccount')}
                onPickDate={() => setOverlay('date')}
                repeatPill={repeatPill}
                middle={
                  <AmountDisplay
                    ref={amountRef}
                    expr={draft.expr}
                    color={typeColor}
                    error={error}
                    hint={balanceAfterHint(
                      accounts,
                      draft.expr,
                      draft.accountId,
                      draft.toAccountId,
                      draft.fee,
                    )}
                  />
                }
              />
            </>
          ) : (
            <>
              <AmountDisplay
                ref={amountRef}
                expr={draft.expr}
                color={typeColor}
                error={error}
                onPress={() => {
                  Keyboard.dismiss();
                  setPickerOpen(false);
                }}
              />
              <CategoryField
                tree={tree}
                value={draft.categoryId}
                open={pickerOpen}
                onPress={() => {
                  Keyboard.dismiss();
                  setPickerOpen(true);
                }}
              />
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                <FieldPill
                  icon={<Text>{account?.emoji ?? '💳'}</Text>}
                  label={account?.name ?? t('add.chooseAccount')}
                  onPress={() => setOverlay('account')}
                />
                <FieldPill
                  icon={<CalendarDays size={16} color={colors.textBody} strokeWidth={2} />}
                  label={dateLabel}
                  onPress={() => setOverlay('date')}
                />
                {repeatPill}
              </View>
              <VendorField
                value={draft.vendor}
                onChange={(vendor) => draft.set({ vendor })}
                suggestions={suggestions}
                inputRef={vendorRef}
              />
              <NoteField value={draft.note} onChange={(note) => draft.set({ note })} />
            </>
          )}
          {draft.editingId ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <FieldPill
                icon={<Copy size={16} color={colors.transferText} strokeWidth={2} />}
                label={t('add.copy')}
                onPress={() =>
                  router.push({ pathname: '/transaction/copy', params: { id: draft.editingId ?? '' } })
                }
              />
              <FieldPill
                icon={<Trash2 size={16} color={colors.expenseText} strokeWidth={2} />}
                label={t('add.delete')}
                onPress={remove}
              />
              <FieldPill
                icon={
                  <Star
                    size={16}
                    color={colors.accentStrong}
                    fill={starred ? colors.accentStrong : 'transparent'}
                    strokeWidth={2}
                  />
                }
                label={starred ? t('favorites.added') : t('favorites.add')}
                accessibilityLabel={starred ? t('favorites.remove') : t('favorites.add')}
                onPress={toggleFavorite}
              />
            </View>
          ) : null}
        </ScrollView>

        <View style={{ height: bottomHeight, gap: spacing.sm, justifyContent: 'flex-end' }}>
          {pickerOpen && !isTransfer ? (
            <CategoryPicker
              tree={tree}
              value={draft.categoryId}
              onChoose={(categoryId) => {
                draft.set({ categoryId });
                setPickerOpen(false);
                // Next comes the vendor: cursor there, keyboard open (unless one is already set).
                if (!draft.vendor.trim()) setTimeout(() => vendorRef.current?.focus(), 150);
              }}
              onClose={() => setPickerOpen(false)}
              onEdit={() => router.push('/categories')}
            />
          ) : (
            <>
              <Keypad
                withOperators={!isTransfer}
                onPress={(key) => {
                  draft.press(key);
                  setError(null);
                }}
              />
              {isTransfer ? (
                <PrimaryButton
                  label={t('transfer.submit')}
                  color={colors.transferText}
                  onPress={() => save(false)}
                />
              ) : (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  {draft.editingId ? null : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => save(true)}
                      style={{
                        flex: 1,
                        height: 52,
                        borderRadius: radius.md,
                        borderWidth: 1.5,
                        borderColor: colors.grabber,
                        backgroundColor: colors.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text variant="bodyMedium" weight="600" color="textBody" numberOfLines={1}>
                        {t('add.saveAndAdd')}
                      </Text>
                    </Pressable>
                  )}
                  <View style={{ flex: 1.25 }}>
                    <PrimaryButton label={t('add.save')} color={colors.accent} onPress={() => save(false)} />
                  </View>
                </View>
              )}
            </>
          )}
        </View>
      </View>

      <AccountPickerSheet
        visible={overlay === 'account' || overlay === 'toAccount'}
        accounts={accounts}
        selectedId={overlay === 'toAccount' ? draft.toAccountId : draft.accountId}
        disabledId={isTransfer ? (overlay === 'toAccount' ? draft.accountId : draft.toAccountId) : null}
        onSelect={(id) => draft.set(overlay === 'toAccount' ? { toAccountId: id } : { accountId: id })}
        onClose={() => setOverlay(null)}
        onNewAccount={() =>
          router.push({
            pathname: '/account/new',
            params: { selectFor: overlay === 'toAccount' ? 'toAccount' : 'account' },
          })
        }
      />
      {overlay === 'date' ? (
        <DateTimeSheet
          visible
          value={draft.occurredAt}
          onChange={(occurredAt) => draft.set({ occurredAt })}
          onClose={() => setOverlay(null)}
        />
      ) : null}
      {draft.editingId && draft.recurringRuleId ? (
        <SeriesSheet
          ruleId={draft.recurringRuleId}
          visible={overlay === 'repeat'}
          onClose={() => setOverlay(null)}
        />
      ) : (
        <RepeatSheet
          visible={overlay === 'repeat'}
          frequency={draft.repeat}
          installments={draft.installments}
          onChange={(value) => draft.set(value)}
          onClose={() => setOverlay(null)}
        />
      )}
    </View>
  );
}

function PrimaryButton({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      testID="save-button"
      onPress={onPress}
      style={({ pressed }) => ({
        height: 52,
        borderRadius: radius.md,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.9 : 1,
      })}>
      <Text weight="700" style={{ fontSize: 16 }} color="onAccent">
        {label}
      </Text>
    </Pressable>
  );
}
