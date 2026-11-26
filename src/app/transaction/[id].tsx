import { useLocalSearchParams } from 'expo-router';

import { TransactionSheet } from '@/features/add/TransactionSheet';

export default function EditTransactionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionSheet editingId={id} />;
}
