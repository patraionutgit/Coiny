import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import { t } from '@/i18n';
import { accountBalanceOf, getPrimaryAccount } from '@/repositories/accounts';
import { getSettings } from '@/repositories/settings';
import { AmountText } from '@/ui/AmountText';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, shadows, spacing } from '@/ui/tokens';

/** Acasă. Shell until Milestone 4: greeting, primary current-account balance, empty state. */
export default function HomeScreen() {
  const { colors } = useTheme();
  const { name, balance } = useDbQuery((db) => {
    const primary = getPrimaryAccount(db);
    return {
      name: getSettings(db).profileName,
      balance: primary ? accountBalanceOf(db, primary.id) : 0,
    };
  });
  const initials = name
    .split(/s+/)
    .map((p) => p[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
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
            {name ? t('home.greeting', { name }) : t('home.greetingAnon')}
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
              {initials || '🙂'}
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
          amount={balance}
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
