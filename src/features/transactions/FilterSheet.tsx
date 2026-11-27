import { Pressable, ScrollView, View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import { NO_FILTER, type TxnFilter } from '@/domain/search';
import { t } from '@/i18n';
import { listAccountsWithBalances } from '@/repositories/accounts';
import { listCategoryTree } from '@/repositories/categories';
import { Chip } from '@/ui/Chip';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { Text } from '@/ui/Text';
import { spacing } from '@/ui/tokens';

type Props = {
  visible: boolean;
  filter: TxnFilter;
  onChange: (filter: TxnFilter) => void;
  onClose: () => void;
};

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="captionMedium" weight="600" color="textSubtle">
        {title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>{children}</View>
    </View>
  );
}

/** Filtre: type, account and category; changes apply at once. */
export function FilterSheet({ visible, filter, onChange, onClose }: Props) {
  const accounts = useDbQuery((d) => listAccountsWithBalances(d).filter((a) => !a.hidden));
  const expense = useDbQuery((d) => listCategoryTree(d, 'expense'));
  const income = useDbQuery((d) => listCategoryTree(d, 'income'));
  const categories =
    filter.type === 'income' ? income : filter.type === 'expense' ? expense : [...expense, ...income];
  const set = (patch: Partial<TxnFilter>) => onChange({ ...filter, ...patch });

  return (
    <Sheet visible={visible} onClose={onClose} title={t('filters.title')}>
      <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={{ gap: spacing.lg }}>
        <SegmentedControl
          value={filter.type}
          onChange={(type) => set({ type, categoryId: type === 'transfer' ? null : filter.categoryId })}
          segments={[
            { value: 'all', label: t('filters.all') },
            { value: 'expense', label: t('filters.expenses') },
            { value: 'income', label: t('filters.incomes') },
            { value: 'transfer', label: t('filters.transfers') },
          ]}
        />
        <Group title={t('filters.account')}>
          <Chip
            label={t('filters.allAccounts')}
            selected={!filter.accountId}
            onPress={() => set({ accountId: null })}
          />
          {accounts.map((a) => (
            <Chip
              key={a.id}
              label={`${a.emoji} ${a.name}`}
              selected={filter.accountId === a.id}
              onPress={() => set({ accountId: filter.accountId === a.id ? null : a.id })}
            />
          ))}
        </Group>
        {filter.type !== 'transfer' ? (
          <Group title={t('filters.category')}>
            <Chip
              label={t('filters.allCategories')}
              selected={!filter.categoryId}
              onPress={() => set({ categoryId: null })}
            />
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={`${c.emoji} ${c.name}`}
                selected={filter.categoryId === c.id}
                onPress={() => set({ categoryId: filter.categoryId === c.id ? null : c.id })}
              />
            ))}
          </Group>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange({ ...NO_FILTER, query: filter.query })}
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="bodyStrong" color="accentStrong">
            {t('filters.reset')}
          </Text>
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}
