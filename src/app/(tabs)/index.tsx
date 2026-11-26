import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { t } from '@/i18n';
import { AmountText } from '@/ui/AmountText';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, shadows, spacing } from '@/ui/tokens';

/** Acasă. Milestone 0 shell: header, hero card for the primary account, empty state. */
export default function HomeScreen() {
  const { colors } = useTheme();
  return (
    <Screen
      header={
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: spacing.lg,
          }}>
          <Text variant="screenTitle" accessibilityRole="header">
            {t('home.greeting', { name: 'Ionuț' })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.settings')}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: colors.accentSoft2,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="captionMedium" weight="700" color="accentStrong">
              IP
            </Text>
          </Pressable>
        </View>
      }>
      <View
        style={[
          {
            backgroundColor: colors.accent,
            borderRadius: radius.cardLg,
            padding: spacing.xl,
            gap: spacing.xs,
          },
          shadows.hero,
        ]}>
        <Text variant="captionMedium" style={{ color: 'rgba(255,255,255,0.8)' }}>
          {t('home.balance')}
        </Text>
        <AmountText
          amount={0}
          tone="neutral"
          variant="heroAmount"
          weight="800"
          style={{ color: colors.onAccent }}
        />
      </View>
      <EmptyState
        emoji="🪙"
        text={t('home.empty')}
        ctaLabel={t('home.emptyCta')}
        onCta={() => router.push('/transaction/new')}
      />
    </Screen>
  );
}
