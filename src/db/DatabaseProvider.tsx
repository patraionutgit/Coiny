import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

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
  prepared = true;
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

  if (error) return onError ? onError(error) : null;
  if (!success) return fallback;
  ensurePrepared();
  return <VersionContext.Provider value={version}>{children}</VersionContext.Provider>;
}

/**
 * Runs a synchronous repository query on every render; renders are triggered after each
 * database write. Queries are local SQLite reads, so this stays fast.
 */
export function useDbQuery<T>(query: (db: AppDb) => T): T {
  useContext(VersionContext);
  return query(db);
}

export { db };
