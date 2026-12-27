import { Redirect } from 'expo-router';

import { useDbQuery } from '@/db/DatabaseProvider';
import { TransactionSheet } from '@/features/add/TransactionSheet';
import { listAccountsWithBalances } from '@/repositories/accounts';
import { getSettings } from '@/repositories/settings';

export default function NewTransactionRoute() {
  // Opened from the home screen widget on a fresh install: the tabs show the onboarding first.
  const needsOnboarding = useDbQuery(
    (d) => !getSettings(d).onboardingDone && listAccountsWithBalances(d).length === 0,
  );
  if (needsOnboarding) return <Redirect href="/" />;
  return <TransactionSheet />;
}
