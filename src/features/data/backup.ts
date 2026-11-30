import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { openDatabaseSync } from 'expo-sqlite';

import { db, sqlite } from '@/db/client';
import { datePart, nowLocal } from '@/domain/dates';
import { listForExport } from '@/repositories/transactions';

import { buildCsv } from './csv';

/** Tables copied on restore, parents first (foreign keys). */
const TABLES = [
  'account_groups',
  'accounts',
  'categories',
  'vendors',
  'recurring_rules',
  'transactions',
  'budgets',
  'tags',
  'transaction_tags',
  'settings',
];

const stamp = () => nowLocal().replace(/[:T]/g, '-');
const quote = (path: string) => `'${path.replace(/'/g, "''")}'`;
/** SQLite wants a file path, not a file:// URI. */
const toPath = (uri: string) => decodeURI(uri.replace(/^file:\/\//, ''));

/** A consistent copy of the database written with VACUUM INTO. */
function snapshot(target: File): void {
  if (target.exists) target.delete();
  sqlite.execSync(`VACUUM INTO ${quote(toPath(target.uri))}`);
}

/** Writes a .coinybackup file (the SQLite database) and opens the share sheet. */
export async function shareBackup(): Promise<void> {
  const file = new File(Paths.cache, `coiny-${datePart(nowLocal())}.coinybackup`);
  snapshot(file);
  await Sharing.shareAsync(file.uri, { dialogTitle: 'Coiny backup', mimeType: 'application/octet-stream' });
}

/** Writes the CSV export to a file and opens the share sheet. */
export async function shareCsv(): Promise<void> {
  const file = new File(Paths.cache, `coiny-transactions-${datePart(nowLocal())}.csv`);
  if (file.exists) file.delete();
  file.create();
  file.write(buildCsv(listForExport(db)));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
}

export type BackupPreview = { uri: string; name: string; transactions: number; lastDate: string | null };

/** Lets the user pick a backup and reads a preview (count and last date) without touching current data. */
export async function pickBackup(): Promise<BackupPreview | null> {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const dir = new Directory(Paths.cache, 'restore');
  if (!dir.exists) dir.create({ intermediates: true });
  const copy = new File(dir, 'incoming.db');
  if (copy.exists) copy.delete();
  await new File(asset.uri).copy(copy);
  const probe = openDatabaseSync('incoming.db', undefined, toPath(dir.uri));
  try {
    const row = probe.getFirstSync<{ n: number; last: string | null }>(
      'SELECT count(*) AS n, max(occurred_at) AS last FROM transactions WHERE deleted_at IS NULL',
    );
    return { uri: copy.uri, name: asset.name, transactions: row?.n ?? 0, lastDate: row?.last ?? null };
  } catch {
    throw new Error('not-a-backup');
  } finally {
    probe.closeSync();
  }
}

/**
 * Replaces all data with the backup. First writes an automatic safety backup of the current data
 * to documents/autobackups. Copies the columns both databases share, so older backups still load.
 */
export function restoreBackup(preview: BackupPreview): void {
  const autoDir = new Directory(Paths.document, 'autobackups');
  if (!autoDir.exists) autoDir.create({ intermediates: true });
  snapshot(new File(autoDir, `before-restore-${stamp()}.db`));

  const path = toPath(preview.uri);
  sqlite.execSync('PRAGMA foreign_keys = OFF;');
  sqlite.execSync(`ATTACH DATABASE ${quote(path)} AS bak;`);
  try {
    const newer = sqlite.getFirstSync<{ n: number }>(
      'SELECT (SELECT count(*) FROM bak.__drizzle_migrations) - (SELECT count(*) FROM main.__drizzle_migrations) AS n',
    );
    if ((newer?.n ?? 0) > 0) throw new Error('backup-newer');
    sqlite.withTransactionSync(() => {
      for (const table of TABLES) {
        const own = sqlite
          .getAllSync<{ name: string }>(`PRAGMA main.table_info(${table})`)
          .map((c) => c.name);
        const theirs = new Set(
          sqlite.getAllSync<{ name: string }>(`PRAGMA bak.table_info(${table})`).map((c) => c.name),
        );
        sqlite.execSync(`DELETE FROM main.${table};`);
        const columns = own.filter((c) => theirs.has(c)).map((c) => `"${c}"`);
        if (columns.length === 0) continue;
        sqlite.execSync(
          `INSERT INTO main.${table} (${columns.join(', ')}) SELECT ${columns.join(', ')} FROM bak.${table};`,
        );
      }
    });
  } finally {
    sqlite.execSync('DETACH DATABASE bak;');
    sqlite.execSync('PRAGMA foreign_keys = ON;');
  }
}
