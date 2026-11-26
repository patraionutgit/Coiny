import { Search, SlidersHorizontal } from 'lucide-react-native';

import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';

export default function TransactionsScreen() {
  return (
    <Screen
      title={t('transactions.title')}
      actions={
        <>
          <IconButton icon={Search} label={t('common.search')} />
          <IconButton icon={SlidersHorizontal} label={t('common.filter')} />
        </>
      }>
      <EmptyState emoji="🧾" text={t('transactions.empty')} />
    </Screen>
  );
}
