import { eq } from 'drizzle-orm';

import { settings } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { NEW_PACING, type AdPacing } from '@/domain/adPacing';

import type { LanguageChoice } from '@/i18n';

import type { Favorite } from './favorites';

export type Settings = {
  /** ISO code of the currency every amount is shown in; null until chosen (see resolveCurrency). */
  mainCurrency: string | null;
  monthStartDay: number;
  /** "day": months start on monthStartDay; "salary": on the day the salary comes in. */
  monthStartMode: 'day' | 'salary';
  /** Income category that marks the salary (null = the default salary category). */
  salaryCategoryId: string | null;
  /** 1 = Monday, 0 = Sunday. */
  weekStart: number;
  theme: 'system' | 'light' | 'dark';
  /** UI language: the phone's (Romanian if it is Romanian, else English) or a fixed one. */
  language: LanguageChoice;
  accent: string;
  showSwipeHint: boolean;
  includeTransfersInBalance: boolean;
  lastUsedAccountId: string | null;
  profileName: string;
  onboardingDone: boolean;
  /** Saved transactions to add in one tap (newest first). */
  favorites: Favorite[];
  /** Ask for the phone's biometrics / screen lock when opening the app. */
  appLock: boolean;
  /** Ad-free version unlocked (by a promo code). */
  adFree: boolean;
  /** Transactions added so far, for the full-screen ad. */
  adPacing: AdPacing;
  /** Daily reminder time ("21:00"); null = off. */
  reminderTime: string | null;
};

export const DEFAULT_SETTINGS: Settings = {
  mainCurrency: null,
  monthStartDay: 1,
  monthStartMode: 'day',
  salaryCategoryId: null,
  weekStart: 1,
  theme: 'system',
  language: 'system',
  accent: '#6C5CE7',
  showSwipeHint: true,
  includeTransfersInBalance: true,
  lastUsedAccountId: null,
  profileName: '',
  onboardingDone: false,
  favorites: [],
  appLock: false,
  reminderTime: null,
  adFree: false,
  adPacing: NEW_PACING,
};

type Key = keyof Settings;

const LEGACY_TRANSFERS_KEY = 'includeTransfersInSold';

/** All settings, falling back to defaults for missing or unreadable values. */
export function getSettings(db: AppDb): Settings {
  const rows = db.select().from(settings).all();
  const result: Settings = { ...DEFAULT_SETTINGS };
  // Older versions and backups saved this setting under a Romanian key.
  const legacy = rows.find((r) => r.key === LEGACY_TRANSFERS_KEY);
  const ordered = legacy
    ? [{ ...legacy, key: 'includeTransfersInBalance' }, ...rows.filter((r) => r !== legacy)]
    : rows;
  for (const row of ordered) {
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
