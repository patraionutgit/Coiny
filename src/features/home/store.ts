import { create } from 'zustand';

/**
 * The account the Home screen is showing. null = the primary current account (the default on every
 * launch); the switcher picks another one for the rest of the session.
 */
export const useHomeAccount = create<{
  accountId: string | null;
  setAccountId: (accountId: string | null) => void;
}>((set) => ({
  accountId: null,
  setAccountId: (accountId) => set({ accountId }),
}));
