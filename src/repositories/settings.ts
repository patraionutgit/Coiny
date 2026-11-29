import { eq } from 'drizzle-orm';

import { settings } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { Favorite } from './favorites';

export type Settings = {
  mainCurrency: string;
  monthStartDay: number;
  /** "day": months start on monthStartDay; "salary": on the day the salary comes in. */
  monthStartMode: 'day' | 'salary';
  /** Income category that marks the salary (null = the one named Salariu). */
  salaryCategoryId: string | null;
  /** 1 = Monday, 0 = Sunday. */
  weekStart: number;
  theme: 'system' | 'light' | 'dark';
  accent: string;
  showSwipeHint: boolean;
  includeTransfersInSold: boolean;
  lastUsedAccountId: string | null;
  profileName: string;
  onboardingDone: boolean;
  /** Saved transactions to add in one tap (newest first). */
  favorites: Favorite[];
  /** Ask for the phone's biometrics / screen lock when opening the app. */
  appLock: boolean;
  /** Daily reminder time ("21:00"); null = off. */
  reminderTime: string | null;
};

export const DEFAULT_SETTINGS: Settings = {
  mainCurrency: 'RON',
  monthStartDay: 1,
  monthStartMode: 'day',
  salaryCategoryId: null,
  weekStart: 1,
  theme: 'system',
  accent: '#6C5CE7',
  showSwipeHint: true,
  includeTransfersInSold: true,
  lastUsedAccountId: null,
  profileName: '',
  onboardingDone: false,
  favorites: [],
  appLock: false,
  reminderTime: null,
};

type Key = keyof Settings;

/** All settings, falling back to defaults for missing or unreadable values. */
export function getSettings(db: AppDb): Settings {
  const rows = db.select().from(settings).all();
  const result: Settings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (!(row.key in DEFAULT_SETTINGS)) continue;
    try {
      (result as Record<string, unknown>)[row.key] = JSON.parse(row.value);
    } catch {
      // Corrupt value: keep the default.
    }
  }
  return result;
}

export function setSetting<K extends Key>(db: AppDb, key: K, value: Settings[K]): void {
  const json = JSON.stringify(value);
  db.insert(settings)
    .values({ key, value: json })
    .onConflictDoUpdate({ target: settings.key, set: { value: json } })
    .run();
}

export function deleteSetting(db: AppDb, key: Key): void {
  db.delete(settings).where(eq(settings.key, key)).run();
}
