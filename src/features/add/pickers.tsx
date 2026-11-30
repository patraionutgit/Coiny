import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { combine, datePart, nowLocal, parseLocalDate, timePart, type LocalDateTime } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import type { AccountWithBalance } from '@/repositories/accounts';
import { MonthCalendar } from '@/ui/MonthCalendar';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

type AccountProps = {
  visible: boolean;
  accounts: readonly AccountWithBalance[];
  selectedId: string | null;
  disabledId?: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** Shows a "+ new account" button under the list. */
  onNewAccount?: () => void;
};

/** List of accounts with balances; tapping one selects it and closes the sheet. */
export function AccountPickerSheet({
  visible,
  accounts,
  selectedId,
  disabledId,
  onSelect,
  onClose,
  onNewAccount,
}: AccountProps) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('add.chooseAccount')}>
      <ScrollView style={{ maxHeight: 420 }}>
        {accounts
          .filter((a) => !a.hidden)
          .map((a) => {
            const selected = a.id === selectedId;
            const disabled = a.id === disabledId;
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => {
                  onSelect(a.id);
                  onClose();
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  minHeight: 56,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: selected ? colors.accentSoft : 'transparent',
                  opacity: disabled ? 0.4 : 1,
                }}>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: radius.tile,
                    backgroundColor: colors.surfaceMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontSize: 19 }}>{a.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {a.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {a.groupName}
                  </Text>
                </View>
                <Text variant="bodyMedium" weight="600" tabular color="textSubtle">
                  {formatMoney(a.balance)}
                </Text>
              </Pressable>
            );
          })}
        {onNewAccount ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onNewAccount();
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              minHeight: 56,
              paddingHorizontal: spacing.md,
            }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.tile,
                backgroundColor: colors.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Plus size={20} color={colors.accentStrong} strokeWidth={2.4} />
            </View>
            <Text variant="bodyStrong" color="accentStrong">
              {t('add.newAccount')}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}

type DateProps = {
  visible: boolean;
  value: LocalDateTime;
  onChange: (value: LocalDateTime) => void;
  onClose: () => void;
};

/** Day of a transaction (month calendar). The time is kept as it was but not shown. */
export function DateTimeSheet({ visible, value, onChange, onClose }: DateProps) {
  const { colors } = useTheme();
  const date = datePart(value);
  const { year, month } = parseLocalDate(date);
  const [shownMonth, setShownMonth] = useState({ year, month });
  const today = datePart(nowLocal());

  return (
    <Sheet visible={visible} onClose={onClose} title={t('add.dateTitle')}>
      <MonthCalendar
        month={shownMonth}
        onMonthChange={setShownMonth}
        selected={date}
        today={today}
        onSelect={(d) => onChange(combine(d, timePart(value)))}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            const now = nowLocal();
            setShownMonth(parseLocalDate(datePart(now)));
            onChange(now);
          }}
          style={{
            flex: 1,
            height: 48,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: colors.borderStrong,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text variant="bodyStrong" color="textBody">
            {t('add.now')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={{
            flex: 1.25,
            height: 48,
            borderRadius: radius.md,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text variant="bodyStrong" color="onAccent">
            {t('add.done')}
          </Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
