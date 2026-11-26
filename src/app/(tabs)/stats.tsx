import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';

export default function StatsScreen() {
  return (
    <Screen title={t('stats.title')}>
      <EmptyState emoji="📊" text={t('stats.empty')} />
    </Screen>
  );
}
