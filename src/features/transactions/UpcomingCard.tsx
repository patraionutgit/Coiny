import { CalendarClock, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { formatMoney, spokenMoney, type Bani } from '@/domain/money';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

/**
 * Upcoming card ("Urmează"): what is already planned for later this month (bills, installments,
 * a salary dated ahead). Not counted as spent yet; tap to see and edit those transactions.
 */
export function UpcomingCard({
  count,
  expenses,
  income,
  onPress,
}: {
  count: number;
  expenses: Bani;
  income: Bani;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const subtitle = count === 1 ? t('upcoming.countOne') : t('upcoming.count', { count });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        t('upcoming.title'),
        subtitle,
        expenses > 0 ? `${t('summary.expenses')} ${spokenMoney(expenses)}` : '',
        income > 0 ? `${t('summary.income')} ${spokenMoney(income)}` : '',
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.borderStrong,
        backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
      })}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: colors.accentSoft2,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <CalendarClock size={18} color={colors.accent} strokeWidth={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" weight="700">
          {t('upcoming.title')}
        </Text>
        <Text variant="caption" color="textMuted">
          {subtitle}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {expenses > 0 ? (
          <Text variant="bodyStrong" weight="700" tabular color="expenseText">
            {formatMoney(-expenses, { sign: 'always' })}
          </Text>
        ) : null}
        {income > 0 ? (
          <Text variant="captionMedium" weight="700" tabular color="incomeText">
            {formatMoney(income, { sign: 'always' })}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={18} color={colors.textMuted} strokeWidth={2.2} />
    </Pressable>
  );
}
