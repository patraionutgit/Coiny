import { Check } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { CURRENCIES } from '@/domain/currencies';
import { t, type StringKey } from '@/i18n';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

export const currencyName = (code: string) => t(`currency.name.${code}` as StringKey);

/** The list of currencies; tapping one selects it and closes the sheet. */
export function CurrencySheet({
  visible,
  selected,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selected: string;
  onSelect: (code: string) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={t('settings.currencyTitle')}>
      <Text variant="caption" color="textMuted">
        {t('settings.currencyHint')}
      </Text>
      <ScrollView style={{ maxHeight: 460 }}>
        {CURRENCIES.map((c) => {
          const active = c.code === selected;
          return (
            <Pressable
              key={c.code}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${currencyName(c.code)}, ${c.code}`}
              onPress={() => {
                onSelect(c.code);
                onClose();
              }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                minHeight: 52,
                paddingHorizontal: spacing.md,
                borderRadius: radius.md,
                backgroundColor: active ? colors.accentSoft2 : pressed ? colors.surfaceMuted : 'transparent',
              })}>
              <View style={{ width: 48 }}>
                <Text variant="bodyStrong" weight="700">
                  {c.symbol}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium">{currencyName(c.code)}</Text>
                <Text variant="caption" color="textMuted">
                  {c.code}
                </Text>
              </View>
              {active ? <Check size={20} color={colors.accent} strokeWidth={2.4} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}
