import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { datePart, nowLocal } from '@/domain/dates';
import { ensureDistinctCategoryColors } from '@/repositories/categories';
import { runDueRecurring } from '@/repositories/recurring';

import { db } from './client';
import { hasTransactions, seedDemo } from './demo';
import migrations from './migrations/migrations';
import { seedDefaults } from './seed';
import type { AppDb } from './types';

/** Increments on every database write, so screens re-run their queries. */
const VersionContext = createContext(0);

let prepared = false;

/** Seeds defaults (or demo data with EXPO_PUBLIC_SEED_DEMO=1) once per app start, after migrations. */
function ensurePrepared(): void {
  if (prepared) return;
  if (process.env.EXPO_PUBLIC_SEED_DEMO === '1' && !hasTransactions(db)) seedDemo(db);
  else seedDefaults(db);
  addDueRecurring();
  try {
    ensureDistinctCategoryColors(db);
  } catch (e) {
    console.error('Category colours failed', e);
  }
  prepared = true;
}

/** Adds the recurring transactions due by today (app start and every return to the app). */
function addDueRecurring(): void {
  try {
    runDueRecurring(db, datePart(nowLocal()));
  } catch (e) {
    console.error('Recurring transactions failed', e);
  }
}

type Props = { children: ReactNode; fallback?: ReactNode; onError?: (error: Error) => ReactNode };

/** Runs migrations and seeds defaults before rendering the app. */
export function DatabaseProvider({ children, fallback = null, onError }: Props) {
  const { success, error } = useMigrations(db, migrations);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let scheduled = false;
    const sub = addDatabaseChangeListener(() => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        setVersion((v) => v + 1);
      });
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!success) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') addDueRecurring();
    });
    return () => sub.remove();
  }, [success]);

  if (error) return onError ? onError(error) : null;
  if (!success) return fallback;
  ensurePrepared();
  return <VersionContext.Provider value={version}>{children}</VersionContext.Provider>;
}

/**
 * Runs a synchronous repository query and re-runs it after every database write.
 * The database version is an explicit dependency, so memoisation (React Compiler) never
 * serves stale rows; the query function changes when its captured inputs change.
 */
export function useDbQuery<T>(query: (db: AppDb) => T): T {
  const version = useContext(VersionContext);
  // `version` is intentionally a dependency: it changes after every write.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => query(db), [query, version]);
}

export { db };
