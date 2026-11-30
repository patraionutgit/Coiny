import { Check } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { formatDayHeader } from '@/domain/dates';
import { FREQUENCIES, type Frequency } from '@/domain/recurrence';
import { t } from '@/i18n';
import { getRecurringRule, stopRecurring } from '@/repositories/recurring';
import { Chip } from '@/ui/Chip';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

export const frequencyLabel = (f: Frequency) => t(`repeat.${f}`);

const INSTALLMENTS = [null, 3, 6, 12, 24] as const;

/** Pill text, e.g. "Nu se repetă" (does not repeat), "Lunar" (monthly), "Lunar · 6 rate". */
export function repeatLabel(frequency: Frequency | null, installments: number | null): string {
  if (!frequency) return t('add.noRepeat');
  const base = frequencyLabel(frequency);
  return installments ? `${base} · ${t('repeat.installmentsShort', { count: installments })}` : base;
}

type ChooseProps = {
  visible: boolean;
  frequency: Frequency | null;
  installments: number | null;
  onChange: (value: { repeat: Frequency | null; installments: number | null }) => void;
  onClose: () => void;
};

/** Repeat sheet for a new transaction: frequency list + optional number of installments. */
export function RepeatSheet({ visible, frequency, installments, onChange, onClose }: ChooseProps) {
  const { colors } = useTheme();
  const options: (Frequency | null)[] = [null, ...FREQUENCIES];
  return (
    <Sheet visible={visible} onClose={onClose} title={t('add.repeatTitle')}>
      <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ gap: spacing.md }}>
        <View>
          {options.map((f) => {
            const active = f === frequency;
            return (
              <Pressable
                key={f ?? 'none'}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => {
                  onChange({ repeat: f, installments: f ? installments : null });
                  if (!f) onClose();
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: 46,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: active ? colors.accentSoft : 'transparent',
                }}>
                <Text variant="bodyStrong" color={active ? 'accentStrong' : 'text'} style={{ flex: 1 }}>
                  {f ? frequencyLabel(f) : t('add.noRepeat')}
                </Text>
                {active ? <Check size={18} color={colors.accentStrong} strokeWidth={2.4} /> : null}
              </Pressable>
            );
          })}
        </View>
        {frequency ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="captionMedium" weight="600" color="textSubtle">
              {t('repeat.installments')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {INSTALLMENTS.map((n) => (
                <Chip
                  key={n ?? 'none'}
                  label={n ? t('repeat.installmentsCount', { count: n }) : t('repeat.noLimit')}
                  selected={installments === n}
                  onPress={() => onChange({ repeat: frequency, installments: n })}
                />
              ))}
            </View>
            <Text variant="caption" color="textMuted">
              {t('repeat.hint')}
            </Text>
          </View>
        ) : null}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        onPress={onClose}
        style={{
          minHeight: 50,
          borderRadius: radius.md,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="bodyStrong" color="onAccent">
          {t('repeat.done')}
        </Text>
      </Pressable>
    </Sheet>
  );
}

/** For a transaction that belongs to a series: shows the rule and offers to stop repeating. */
export function SeriesSheet({
  ruleId,
  visible,
  onClose,
}: {
  ruleId: string;
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const rule = useDbQuery((d) => getRecurringRule(d, ruleId));
  if (!rule) return null;
  return (
    <Sheet visible={visible} onClose={onClose} title={t('add.repeatTitle')}>
      <View style={{ gap: spacing.md }}>
        <Text variant="bodyStrong">{frequencyLabel(rule.frequency)}</Text>
        <Text color="textMuted">
          {rule.active && rule.nextRunAt
            ? t('repeat.nextOn', { date: formatDayHeader(rule.nextRunAt) })
            : t('repeat.stopped')}
        </Text>
        {rule.active ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              stopRecurring(db, rule.id);
              onClose();
            }}
            style={{
              minHeight: 48,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: colors.expenseText,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="bodyStrong" color="expenseText">
              {t('repeat.stop')}
            </Text>
          </Pressable>
        ) : null}
        <Text variant="caption" color="textMuted">
          {t('repeat.stopHint')}
        </Text>
      </View>
    </Sheet>
  );
}
