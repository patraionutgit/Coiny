import { Pressable, View } from 'react-native';

import type { TransactionType } from '@/domain/transfers';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius } from '@/ui/tokens';

const TYPES: TransactionType[] = ['expense', 'income', 'transfer'];

/** Expense | Income | Transfer tabs, the active segment filled red / green / blue. */
export function TypeTabs({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (t: TransactionType) => void;
}) {
  const { colors } = useTheme();
  const fill: Record<TransactionType, string> = {
    expense: colors.expenseText,
    income: colors.incomeText,
    transfer: colors.transferText,
  };
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('add.type')}
      style={{
        flex: 1,
        flexDirection: 'row',
        gap: 4,
        padding: 4,
        borderRadius: 14,
        backgroundColor: colors.segmentTrack,
      }}>
      {TYPES.map((type) => {
        const active = type === value;
        return (
          <Pressable
            key={type}
            testID={`type-${type}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(type)}
            style={{
              flex: 1,
              minHeight: 36,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? fill[type] : 'transparent',
            }}>
            <Text variant="captionMedium" weight="600" color={active ? 'onAccent' : 'textSubtle'}>
              {t(`add.type.${type}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
