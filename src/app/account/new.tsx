import { useLocalSearchParams } from 'expo-router';

import { AccountFormScreen } from '@/features/accounts/AccountFormScreen';

export default function NewAccountRoute() {
  const { selectFor } = useLocalSearchParams<{ selectFor?: 'account' | 'toAccount' }>();
  return <AccountFormScreen selectFor={selectFor} />;
}
