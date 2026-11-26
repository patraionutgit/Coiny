import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

type Props = {
  emoji: string;
  text: string;
  ctaLabel?: string;
  onCta?: () => void;
};

export function EmptyState({ emoji, text, ctaLabel, onCta }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxxl * 1.5, gap: spacing.md }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: radius.cardLg,
          backgroundColor: colors.accentSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ fontSize: 34 }} accessible={false}>
          {emoji}
        </Text>
      </View>
      <Text variant="body" color="textMuted" align="center" style={{ maxWidth: 260 }}>
        {text}
      </Text>
      {ctaLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCta}
          style={{
            marginTop: spacing.xs,
            minHeight: 44,
            paddingHorizontal: spacing.xl,
            borderRadius: radius.md,
            backgroundColor: colors.accent,
            justifyContent: 'center',
          }}>
          <Text variant="bodyStrong" color="onAccent">
            {ctaLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
