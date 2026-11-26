import { ArrowUpDown, CalendarDays, Pencil, Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { evaluate } from '@/domain/calculator';
import { formatMoney, parseMoney } from '@/domain/money';
import { t } from '@/i18n';
import type { AccountWithBalance } from '@/repositories/accounts';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fontFamily, radius, spacing } from '@/ui/tokens';

import { useDraft } from './draft';
import { FieldPill } from './fields';

type CardProps = { label: string; account: AccountWithBalance | undefined; onPress: () => void };

function AccountCard({ label, account, onPress }: CardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${account?.name ?? t('add.chooseAccount')}`}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: 14,
        paddingHorizontal: spacing.lg,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        backgroundColor: colors.surface,
      }}>
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: radius.tile,
          backgroundColor: colors.surfaceMuted,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ fontSize: 20 }}>{account?.emoji ?? '❔'}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" color="textMuted">
          {label}
        </Text>
        <Text variant="bodyStrong" numberOfLines={1}>
          {account?.name ?? t('add.chooseAccount')}
        </Text>
      </View>
      {account ? (
        <Text variant="bodyMedium" weight="600" tabular color="textSubtle">
          {formatMoney(account.balance)}
        </Text>
      ) : null}
    </Pressable>
  );
}

type PromptProps = {
  visible: boolean;
  title: string;
  initial: string;
  numeric?: boolean;
  onSubmit: (value: string) => void;
  onClose: () => void;
};

/** Small sheet with one text input (fee, note). */
function PromptSheet({ visible, title, initial, numeric, onSubmit, onClose }: PromptProps) {
  const { colors } = useTheme();
  const [text, setText] = useState(initial);
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <TextInput
        autoFocus
        value={text}
        onChangeText={setText}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        accessibilityLabel={title}
        onSubmitEditing={() => {
          onSubmit(text);
          onClose();
        }}
        style={{
          minHeight: 48,
          paddingHorizontal: 14,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          fontFamily: fontFamily['400'],
          fontSize: 16,
          color: colors.text,
        }}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          onSubmit(text);
          onClose();
        }}
        style={{
          height: 48,
          borderRadius: radius.md,
          backgroundColor: colors.transferText,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="bodyStrong" color="onAccent">
          {t('add.done')}
        </Text>
      </Pressable>
    </Sheet>
  );
}

type Props = {
  accounts: readonly AccountWithBalance[];
  /** Rendered between the account cards and the pills (the amount). */
  middle?: ReactNode;
  dateLabel: string;
  onPickFrom: () => void;
  onPickTo: () => void;
  onPickDate: () => void;
};

/** Transfer form fields: Din / În cards with a swap button, "Sold după" hint, date, fee and note pills. */
export function TransferFields({ accounts, middle, dateLabel, onPickFrom, onPickTo, onPickDate }: Props) {
  const { colors } = useTheme();
  const draft = useDraft();
  const [prompt, setPrompt] = useState<'fee' | 'note' | null>(null);
  const from = accounts.find((a) => a.id === draft.accountId);
  const to = accounts.find((a) => a.id === draft.toAccountId);

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: spacing.sm }}>
        <AccountCard label={t('transfer.from')} account={from} onPress={onPickFrom} />
        <AccountCard label={t('transfer.to')} account={to} onPress={onPickTo} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('transfer.swap')}
          onPress={() => draft.set({ accountId: draft.toAccountId, toAccountId: draft.accountId })}
          style={{
            position: 'absolute',
            right: 64,
            top: '50%',
            marginTop: -22,
            width: 44,
            height: 44,
            borderRadius: 22,
            borderWidth: 4,
            borderColor: colors.bg,
            backgroundColor: colors.transferText,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <ArrowUpDown size={18} color="#FFFFFF" strokeWidth={2.2} />
        </Pressable>
      </View>
      {middle}
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <FieldPill
          icon={<CalendarDays size={16} color={colors.textBody} strokeWidth={2} />}
          label={dateLabel}
          onPress={onPickDate}
        />
        <FieldPill
          icon={<Plus size={16} color={colors.textBody} strokeWidth={2} />}
          label={draft.fee ? t('transfer.feeValue', { amount: formatMoney(draft.fee) }) : t('transfer.fee')}
          onPress={() => setPrompt('fee')}
        />
        <FieldPill
          icon={<Pencil size={14} color={colors.textBody} strokeWidth={2} />}
          label={draft.note ? t('transfer.noteValue', { note: draft.note }) : t('add.noteLabel')}
          onPress={() => setPrompt('note')}
        />
      </View>
      {prompt ? (
        <PromptSheet
          visible
          title={prompt === 'fee' ? t('transfer.feePrompt') : t('add.noteLabel')}
          numeric={prompt === 'fee'}
          initial={
            prompt === 'fee' ? (draft.fee ? formatMoney(draft.fee, { currency: false }) : '') : draft.note
          }
          onSubmit={(text) =>
            prompt === 'fee'
              ? draft.set({ fee: Math.max(0, parseMoney(text.replace('.', ',')) ?? 0) })
              : draft.set({ note: text.trim() })
          }
          onClose={() => setPrompt(null)}
        />
      ) : null}
    </View>
  );
}

/** "Sold după: ING 31.500 lei · Economii 3.500 lei" for the current transfer draft. */
export function balanceAfterHint(
  accounts: readonly AccountWithBalance[],
  expr: string,
  fromId: string | null,
  toId: string | null,
  fee: number,
) {
  const from = accounts.find((a) => a.id === fromId);
  const to = accounts.find((a) => a.id === toId);
  if (!from || !to || from.id === to.id) return null;
  const amount = evaluate(expr);
  return t('transfer.balanceAfter', {
    from: `${from.name} ${formatMoney(from.balance - amount - fee)}`,
    to: `${to.name} ${formatMoney(to.balance + amount)}`,
  });
}
