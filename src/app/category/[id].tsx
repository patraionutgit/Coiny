import { useLocalSearchParams } from 'expo-router';

import { CategoryDetailScreen } from '@/features/stats/CategoryDetailScreen';

export default function CategoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CategoryDetailScreen id={id} />;
}
