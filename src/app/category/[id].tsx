import { useLocalSearchParams } from 'expo-router';

import { CategoryDetailScreen } from '@/features/stats/CategoryDetailScreen';

type Params = { id: string; period?: 'week' | 'year' | 'range'; start?: string; end?: string };

export default function CategoryRoute() {
  const { id, period, start, end } = useLocalSearchParams<Params>();
  return (
    <CategoryDetailScreen
      id={id}
      initial={period && start && end ? { kind: period, start, end } : undefined}
    />
  );
}
