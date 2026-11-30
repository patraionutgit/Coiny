import type { AppDb } from '@/db/types';
import type { Bani } from '@/domain/money';
import type { TransactionType } from '@/domain/transfers';
import { newId } from '@/utils/id';

import { getSettings, setSetting } from './settings';

/**
 * A saved transaction to add again in one tap (a favourite). Kept in settings as JSON, so it is
 * part of backups without a schema change.
 */
export type Favorite = {
  id: string;
  /** Transaction the favourite was made from (to show the star on it). */
  sourceId: string | null;
  label: string;
  type: TransactionType;
  amount: Bani;
  accountId: string;
  toAccountId: string | null;
  fee: Bani;
  categoryId: string | null;
  vendor: string;
  note: string;
};

export const MAX_FAVORITES = 12;

export function listFavorites(db: AppDb): Favorite[] {
  return getSettings(db).favorites;
}

export function addFavorite(db: AppDb, favorite: Omit<Favorite, 'id'>): Favorite[] {
  const next = [{ ...favorite, id: newId() }, ...listFavorites(db)].slice(0, MAX_FAVORITES);
  setSetting(db, 'favorites', next);
  return next;
}

export function removeFavorite(db: AppDb, id: string): void {
  setSetting(
    db,
    'favorites',
    listFavorites(db).filter((f) => f.id !== id),
  );
}

export function favoriteForTransaction(db: AppDb, transactionId: string): Favorite | undefined {
  return listFavorites(db).find((f) => f.sourceId === transactionId);
}
