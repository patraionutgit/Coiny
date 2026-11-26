import { Copy, Trash2 } from 'lucide-react-native';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  type SharedValue,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import { rowTitle, type TransactionListItem } from '@/repositories/transactions';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { rowSubtitle } from './subtitle';
import { RowAmount, RowText, RowTile } from './TransactionRowView';

const ACTION_WIDTH = 76;

/** Action panel, invisible until the row moves (no colour bleeding at rounded corners). */
function RightActions({ progress, children }: { progress: SharedValue<number>; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.value > 0.01 ? 1 : 0 }));
  return (
    <Animated.View style={[{ flexDirection: 'row', width: ACTION_WIDTH * 2 }, style]}>
      {children}
    </Animated.View>
  );
}

/** Keeps at most one row open across the list. */
let openRow: SwipeableMethods | null = null;
export function closeOpenRow() {
  openRow?.close();
  openRow = null;
}

type Props = {
  item: TransactionListItem;
  first: boolean;
  last: boolean;
  highlighted: boolean;
  onCopy: (item: TransactionListItem) => void;
  onDelete: (item: TransactionListItem) => void;
  onEdit: (item: TransactionListItem) => void;
  onActionUsed: () => void;
};

/** One transaction row inside the day card; swipe left (or tap) reveals Copiază / Șterge. */
export function SwipeRow({ item, first, last, highlighted, onCopy, onDelete, onEdit, onActionUsed }: Props) {
  const { colors } = useTheme();
  const ref = useRef<SwipeableMethods>(null);
  const isOpen = useRef(false);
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
  const corner = {
    borderTopLeftRadius: first ? radius.card : 0,
    borderTopRightRadius: first ? radius.card : 0,
    borderBottomLeftRadius: last ? radius.card : 0,
    borderBottomRightRadius: last ? radius.card : 0,
  };

  const act = (fn: (i: TransactionListItem) => void) => () => {
    ref.current?.close();
    onActionUsed();
    fn(item);
  };

  return (
    <View
      style={[
        corner,
        {
          overflow: 'hidden',
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: first ? 1 : 0,
          borderBottomWidth: last ? 1 : 0,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}>
      <ReanimatedSwipeable
        ref={ref}
        friction={1.5}
        rightThreshold={40}
        overshootRight={false}
        onSwipeableWillOpen={() => {
          if (openRow && openRow !== ref.current) openRow.close();
          openRow = ref.current;
          isOpen.current = true;
        }}
        onSwipeableWillClose={() => {
          isOpen.current = false;
          if (openRow === ref.current) openRow = null;
        }}
        renderRightActions={(progress) => (
          <RightActions progress={progress}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('add.copy')} ${rowTitle(item)}`}
              onPress={act(onCopy)}
              style={{
                flex: 1,
                backgroundColor: colors.transferText,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}>
              <Copy size={18} color="#FFFFFF" strokeWidth={2} />
              <Text variant="caption" weight="600" color="onAccent">
                {t('add.copy')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('add.delete')} ${rowTitle(item)}`}
              onPress={act(onDelete)}
              style={{
                flex: 1,
                backgroundColor: colors.expenseText,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
              }}>
              <Trash2 size={18} color="#FFFFFF" strokeWidth={2} />
              <Text variant="caption" weight="600" color="onAccent">
                {t('add.delete')}
              </Text>
            </Pressable>
          </RightActions>
        )}>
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
              { name: 'longpress', label: t('transactions.edit') },
            ]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'copy') onCopy(item);
              else if (e.nativeEvent.actionName === 'delete') onDelete(item);
              else onEdit(item);
            }}
            onPress={() => {
              if (isOpen.current) ref.current?.close();
              else ref.current?.openRight();
            }}
            onLongPress={() => {
              closeOpenRow();
              onEdit(item);
            }}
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
      </ReanimatedSwipeable>
    </View>
  );
}
