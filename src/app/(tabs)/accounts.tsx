import { Ellipsis, Plus } from 'lucide-react-native';

import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';

export default function AccountsScreen() {
  return (
    <Screen
      title={t('accounts.title')}
      actions={
        <>
          <IconButton icon={Plus} label={t('accounts.emptyCta')} />
          <IconButton icon={Ellipsis} label={t('common.settings')} />
        </>
      }>
      <EmptyState emoji="🏦" text={t('accounts.empty')} />
    </Screen>
  );
}
