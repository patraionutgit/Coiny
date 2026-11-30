import { getCurrency } from '@/domain/currencies';
import type { AppDb } from '@/db/types';
import type { Bani } from '@/domain/money';
import { createAccount, listGroups } from '@/repositories/accounts';
import { setBudget } from '@/repositories/budgets';
import { setSetting } from '@/repositories/settings';

export type OnboardingInput = {
  name: string;
  cash: { enabled: boolean; balance: Bani; label: string };
  bank: { enabled: boolean; balance: Bani; label: string };
  card: { enabled: boolean; owed: Bani; label: string };
  budget: Bani | null;
};

/** Creates the chosen accounts (the bank account is primary), the optional budget and marks onboarding done. */
export function finishOnboarding(db: AppDb, input: OnboardingInput): void {
  db.transaction((tx) => {
    const groups = listGroups(tx);
    const group = (type: string) => groups.find((g) => g.type === type)?.id;
    const bankGroup = group('bank');
    const cashGroup = group('cash');
    const cardGroup = group('credit_card');
    // Always keep one primary account: the bank account, else cash.
    const bankPrimary = input.bank.enabled;
    if (input.cash.enabled && cashGroup) {
      createAccount(tx, {
        groupId: cashGroup,
        name: input.cash.label,
        emoji: '💵',
        initialBalance: input.cash.balance,
        isPrimary: !bankPrimary,
      });
    }
    if (input.bank.enabled && bankGroup) {
      createAccount(tx, {
        groupId: bankGroup,
        name: input.bank.label,
        emoji: '🏦',
        initialBalance: input.bank.balance,
        isPrimary: true,
      });
    }
    if (input.card.enabled && cardGroup) {
      createAccount(tx, {
        groupId: cardGroup,
        name: input.card.label,
        emoji: '💳',
        initialBalance: -Math.abs(input.card.owed),
      });
    }
    if (!input.cash.enabled && !input.bank.enabled && cashGroup) {
      createAccount(tx, { groupId: cashGroup, name: input.cash.label, emoji: '💵', isPrimary: true });
    }
    if (input.budget && input.budget > 0) setBudget(tx, null, input.budget);
    setSetting(tx, 'profileName', input.name.trim());
    // Keep the currency shown during onboarding (the phone's), so it does not change later.
    setSetting(tx, 'mainCurrency', getCurrency().code);
    setSetting(tx, 'onboardingDone', true);
  });
}
