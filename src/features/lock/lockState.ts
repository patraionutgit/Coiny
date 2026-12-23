import { create } from 'zustand';

/** Whether the lock screen covers the app now (ads must not load under it). */
export const useIsLocked = create<{ locked: boolean }>(() => ({ locked: false }));
