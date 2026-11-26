import { useLocalSearchParams } from 'expo-router';

import { CopySheet } from '@/features/transactions/CopySheet';

export default function CopyTransactionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CopySheet id={id} />;
}
