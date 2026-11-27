import { Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { combine, datePart, nowLocal, parseLocalDate, timePart, type LocalDateTime } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import type { AccountWithBalance } from '@/repositories/accounts';
import { IconButton } from '@/ui/IconButton';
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
  /** Shows "+ Cont nou" under the list. */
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

type StepperProps = {
  label: string;
  value: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

function Stepper({ label, value, max, step, onChange }: StepperProps) {
  const wrap = (v: number) => ((v % (max + 1)) + max + 1) % (max + 1);
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <IconButton
        icon={Plus}
        label={t('add.increase', { what: label })}
        onPress={() => onChange(wrap(value + step))}
      />
      <Text
        tabular
        weight="700"
        style={{ fontSize: 32 }}
        accessibilityLabel={`${label} ${value}`}
        maxFontSizeMultiplier={1.3}>
        {String(value).padStart(2, '0')}
      </Text>
      <IconButton
        icon={Minus}
        label={t('add.decrease', { what: label })}
        onPress={() => onChange(wrap(value - step))}
      />
    </View>
  );
}

type DateProps = {
  visible: boolean;
  value: LocalDateTime;
  onChange: (value: LocalDateTime) => void;
  onClose: () => void;
};

/** Date (month calendar) and time (hour/minute steppers) for a transaction. */
export function DateTimeSheet({ visible, value, onChange, onClose }: DateProps) {
  const { colors } = useTheme();
  const date = datePart(value);
  const [hh = 0, mm = 0] = timePart(value).split(':').map(Number);
  const { year, month } = parseLocalDate(date);
  const [shownMonth, setShownMonth] = useState({ year, month });
  const today = datePart(nowLocal());
  const setTime = (h: number, m: number) =>
    onChange(combine(date, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`));

  return (
    <Sheet visible={visible} onClose={onClose} title={t('add.dateTitle')}>
      <MonthCalendar
        month={shownMonth}
        onMonthChange={setShownMonth}
        selected={date}
        today={today}
        onSelect={(d) => onChange(combine(d, timePart(value)))}
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.lg,
          paddingVertical: spacing.sm,
        }}>
        <Stepper label={t('add.hour')} value={hh} max={23} step={1} onChange={(h) => setTime(h, mm)} />
        <Text weight="700" style={{ fontSize: 32 }}>
          :
        </Text>
        <Stepper label={t('add.minute')} value={mm} max={59} step={5} onChange={(m) => setTime(hh, m)} />
      </View>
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
