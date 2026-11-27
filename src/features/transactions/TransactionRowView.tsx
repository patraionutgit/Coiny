import { ArrowLeftRight } from 'lucide-react-native';
import { View } from 'react-native';

import { formatMoney } from '@/domain/money';
import { rowTitle, type TransactionListItem } from '@/repositories/transactions';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

/** Emoji tile for a row: category emoji on its tint, or ⇄ on a tinted tile for transfers. */
export function RowTile({ item }: { item: TransactionListItem }) {
  const { colors, tileColor } = useTheme();
  if (item.type === 'transfer') {
    const tone = item.effect.tone;
    const bg =
      tone === 'expense' ? colors.expenseSoft : tone === 'income' ? colors.incomeSoft : colors.transferSoft;
    const fg =
      tone === 'expense' ? colors.expenseText : tone === 'income' ? colors.incomeText : colors.transferText;
    return (
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.tile,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <ArrowLeftRight size={18} color={fg} strokeWidth={2.2} />
      </View>
    );
  }
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.tile,
        backgroundColor:
          item.categoryTint && item.categoryColor
            ? tileColor(item.categoryTint, item.categoryColor)
            : colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ fontSize: 19 }}>{item.categoryEmoji ?? '📦'}</Text>
    </View>
  );
}

/** Signed amount text in the row's tone: −45,50 lei (red), +35.200 lei (green), 500 lei (blue). */
export function RowAmount({ item }: { item: TransactionListItem }) {
  const { tone, signed } = item.effect;
  const color = tone === 'expense' ? 'expenseText' : tone === 'income' ? 'incomeText' : 'transferText';
  const text = formatMoney(signed, { sign: tone === 'transfer' ? 'none' : 'always' });
  return (
    <Text variant="bodyStrong" weight="700" tabular color={color} numberOfLines={1}>
      {text}
    </Text>
  );
}

/** Title + subtitle block used by rows and the copy summary. */
export function RowText({ item, subtitle }: { item: TransactionListItem; subtitle: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="bodyStrong" numberOfLines={1}>
        {rowTitle(item)}
      </Text>
      <Text variant="caption" color="textMuted" numberOfLines={2} style={{ fontSize: 12.5 }}>
        {subtitle}
      </Text>
    </View>
  );
}

export const rowGap = spacing.md;
