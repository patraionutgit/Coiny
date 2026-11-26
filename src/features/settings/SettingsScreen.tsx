import { router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { View } from 'react-native';

import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { spacing } from '@/ui/tokens';

/** Settings (filled in Milestone 5). */
export function SettingsScreen() {
  return (
    <Screen
      header={
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <IconButton
            icon={ArrowLeft}
            variant="plain"
            label={t('category.back')}
            onPress={() => router.back()}
          />
          <Text variant="screenTitle" accessibilityRole="header">
            {t('settings.title')}
          </Text>
        </View>
      }>
      <EmptyState emoji="⚙️" text={t('common.comingSoon')} />
    </Screen>
  );
}
