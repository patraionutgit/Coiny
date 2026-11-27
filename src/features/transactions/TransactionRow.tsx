import { useEffect } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import { rowTitle, type TransactionListItem } from '@/repositories/transactions';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { rowSubtitle } from './subtitle';
import { RowAmount, RowText, RowTile } from './TransactionRowView';

type Props = {
  item: TransactionListItem;
  first: boolean;
  last: boolean;
  highlighted: boolean;
  onCopy: (item: TransactionListItem) => void;
  onDelete: (item: TransactionListItem) => void;
  onEdit: (item: TransactionListItem) => void;
};

/**
 * One transaction row inside the day card. Tap opens it (Copiază / Șterge are there too);
 * long-press offers Copiază / Șterge directly. No swipe, so scrolling never gets caught by a row.
 */
export function TransactionRow({ item, first, last, highlighted, onCopy, onDelete, onEdit }: Props) {
  const { colors } = useTheme();
  const flash = useSharedValue(0);

  useEffect(() => {
    if (!highlighted) return;
    flash.value = 1;
    flash.value = withTiming(0, { duration: 2000 });
  }, [highlighted, flash]);

  const background = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(flash.value, [0, 1], [colors.surface, colors.accentSoft2]),
  }));

  const subtitle = rowSubtitle(item);
  const actions = () =>
    Alert.alert(rowTitle(item), formatMoney(item.effect.signed), [
      // Android lays out three buttons as neutral (left), negative, positive (right).
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('add.delete'), style: 'destructive', onPress: () => onDelete(item) },
      { text: t('add.copy'), onPress: () => onCopy(item) },
    ]);

  return (
    <View
      style={{
        overflow: 'hidden',
        borderTopLeftRadius: first ? radius.card : 0,
        borderTopRightRadius: first ? radius.card : 0,
        borderBottomLeftRadius: last ? radius.card : 0,
        borderBottomRightRadius: last ? radius.card : 0,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderTopWidth: first ? 1 : 0,
        borderBottomWidth: last ? 1 : 0,
        borderColor: colors.border,
        backgroundColor: colors.surface,
      }}>
      <Animated.View style={background}>
        <Pressable
          testID={`row-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={t('transactions.rowA11y', {
            title: rowTitle(item),
            subtitle,
            amount: formatMoney(item.effect.signed),
          })}
          accessibilityActions={[
            { name: 'copy', label: t('add.copy') },
            { name: 'delete', label: t('add.delete') },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'copy') onCopy(item);
            else if (e.nativeEvent.actionName === 'delete') onDelete(item);
          }}
          onPress={() => onEdit(item)}
          onLongPress={actions}
          android_ripple={{ color: colors.accentSoft }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md + 2,
            minHeight: 64,
          }}>
          <RowTile item={item} />
          <RowText item={item} subtitle={subtitle} />
          <RowAmount item={item} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
