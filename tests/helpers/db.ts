import path from 'node:path';

import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import initSqlJs from 'sql.js';

import * as schema from '@/db/schema';
import type { AppDb } from '@/db/types';

/** A fresh in-memory database with all migrations applied. */
export async function createTestDb(): Promise<AppDb> {
  const SQL = await initSqlJs();
  const client = new SQL.Database();
  client.exec('PRAGMA foreign_keys = ON;');
  const db = drizzle(client, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../src/db/migrations') });
  return db;
}
