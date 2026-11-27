import { Star } from 'lucide-react-native';
import { Alert, Pressable, ScrollView } from 'react-native';

import { db } from '@/db/DatabaseProvider';
import { formatMoney } from '@/domain/money';
import { t } from '@/i18n';
import { removeFavorite, type Favorite } from '@/repositories/favorites';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { bankText, type Draft } from './draft';

/** Draft fields a favourite fills in (date stays "now"). */
export function favoriteToDraft(f: Favorite): Partial<Draft> {
  return {
    type: f.type,
    expr: bankText(f.amount),
    accountId: f.accountId,
    toAccountId: f.toAccountId,
    fee: f.fee,
    categoryId: f.categoryId,
    vendor: f.vendor,
    note: f.note,
  };
}

/** Horizontal row of ⭐ favourites at the top of a new transaction; long-press removes one. */
export function FavoritesRow({
  favorites,
  onApply,
}: {
  favorites: readonly Favorite[];
  onApply: (f: Favorite) => void;
}) {
  const { colors } = useTheme();
  if (favorites.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}>
      {favorites.map((f) => (
        <Pressable
          key={f.id}
          accessibilityRole="button"
          accessibilityLabel={`${t('favorites.use')}: ${f.label}, ${formatMoney(f.amount)}`}
          accessibilityHint={t('favorites.removeHint')}
          onPress={() => onApply(f)}
          onLongPress={() =>
            Alert.alert(t('favorites.removeTitle', { name: f.label }), undefined, [
              { text: t('add.keepEditing'), style: 'cancel' },
              { text: t('favorites.remove'), style: 'destructive', onPress: () => removeFavorite(db, f.id) },
            ])
          }
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 36,
            paddingHorizontal: spacing.md,
            borderRadius: radius.pill,
            backgroundColor: colors.accentSoft2,
          }}>
          <Star size={14} color={colors.accentStrong} fill={colors.accentStrong} strokeWidth={2} />
          <Text
            variant="captionMedium"
            weight="600"
            color="accentStrong"
            numberOfLines={1}
            style={{ maxWidth: 160 }}>
            {`${f.label} · ${formatMoney(f.amount)}`}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
