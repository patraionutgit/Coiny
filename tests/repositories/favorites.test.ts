/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import type { AppDb } from '@/db/types';
import { favoriteToDraft } from '@/features/add/favorites';
import {
  addFavorite,
  favoriteForTransaction,
  listFavorites,
  MAX_FAVORITES,
  removeFavorite,
} from '@/repositories/favorites';

import { createTestDb } from '../helpers/db';

jest.mock('@/db/DatabaseProvider', () => ({ db: {} }));

let db: AppDb;

beforeEach(async () => {
  db = await createTestDb();
  seedDefaults(db);
});

const netflix = {
  sourceId: 'tx1',
  label: 'Netflix',
  type: 'expense' as const,
  amount: 4900,
  accountId: 'card',
  toAccountId: null,
  fee: 0,
  categoryId: 'subs',
  vendor: 'Netflix',
  note: '',
};

describe('favorites', () => {
  it('adds newest first, finds by source transaction, removes', () => {
    addFavorite(db, netflix);
    addFavorite(db, { ...netflix, sourceId: 'tx2', label: 'Spotify', amount: 2500 });
    expect(listFavorites(db).map((f) => f.label)).toEqual(['Spotify', 'Netflix']);
    const fav = favoriteForTransaction(db, 'tx1');
    expect(fav).toMatchObject({ label: 'Netflix', amount: 4900 });
    removeFavorite(db, fav!.id);
    expect(listFavorites(db).map((f) => f.label)).toEqual(['Spotify']);
  });

  it('keeps at most a dozen', () => {
    for (let i = 0; i < MAX_FAVORITES + 3; i++) addFavorite(db, { ...netflix, label: `F${i}` });
    expect(listFavorites(db)).toHaveLength(MAX_FAVORITES);
    expect(listFavorites(db)[0]?.label).toBe(`F${MAX_FAVORITES + 2}`);
  });

  it('fills the add form', () => {
    const [fav] = addFavorite(db, netflix);
    expect(favoriteToDraft(fav!)).toEqual({
      type: 'expense',
      expr: '49',
      accountId: 'card',
      toAccountId: null,
      fee: 0,
      categoryId: 'subs',
      vendor: 'Netflix',
      note: '',
    });
  });
});
