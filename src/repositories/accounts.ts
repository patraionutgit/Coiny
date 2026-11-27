import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';

import { accountGroups, accounts, transactions, type AccountGroupType, type AccountRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { accountBalance, netWorth, type AccountFlows, type NetWorth } from '@/domain/balances';
import { nowLocal, type LocalDateTime } from '@/domain/dates';
import type { Bani } from '@/domain/money';
import { newId, nowUtc } from '@/utils/id';

export type NewAccount = {
  groupId: string;
  name: string;
  emoji?: string;
  color?: string;
  initialBalance?: Bani;
  isPrimary?: boolean;
  includeInTotals?: boolean;
  hidden?: boolean;
  description?: string | null;
  creditLimit?: Bani | null;
  statementDay?: number | null;
  paymentDay?: number | null;
  paymentAccountId?: string | null;
  last4?: string | null;
  goalAmount?: Bani | null;
  sortOrder?: number;
};

export type AccountWithBalance = AccountRow & {
  balance: Bani;
  groupType: AccountGroupType;
  groupName: string;
};

export function listGroups(db: AppDb) {
  return db
    .select()
    .from(accountGroups)
    .where(isNull(accountGroups.deletedAt))
    .orderBy(asc(accountGroups.sortOrder))
    .all();
}

export function createGroup(db: AppDb, input: { name: string; type: AccountGroupType; sortOrder?: number }) {
  const id = newId();
  db.insert(accountGroups)
    .values({ id, name: input.name, type: input.type, sortOrder: input.sortOrder ?? 0 })
    .run();
  return id;
}

export function createAccount(db: AppDb, input: NewAccount): string {
  const id = newId();
  db.transaction((tx) => {
    if (input.isPrimary) clearPrimary(tx);
    tx.insert(accounts)
      .values({ id, ...input, isPrimary: input.isPrimary ?? false })
      .run();
  });
  return id;
}

export function updateAccount(db: AppDb, id: string, patch: Partial<NewAccount>): void {
  db.transaction((tx) => {
    if (patch.isPrimary) clearPrimary(tx);
    tx.update(accounts)
      .set({ ...patch, updatedAt: nowUtc() })
      .where(eq(accounts.id, id))
      .run();
  });
}

function clearPrimary(db: AppDb) {
  db.update(accounts)
    .set({ isPrimary: false, updatedAt: nowUtc() })
    .where(eq(accounts.isPrimary, true))
    .run();
}

export function setPrimaryAccount(db: AppDb, id: string): void {
  updateAccount(db, id, { isPrimary: true });
}

export function archiveAccount(db: AppDb, id: string): void {
  db.update(accounts).set({ deletedAt: nowUtc(), isPrimary: false }).where(eq(accounts.id, id)).run();
}

export function getAccount(db: AppDb, id: string): AccountRow | undefined {
  return db.select().from(accounts).where(eq(accounts.id, id)).get();
}

export function getPrimaryAccount(db: AppDb): AccountRow | undefined {
  return db
    .select()
    .from(accounts)
    .where(and(eq(accounts.isPrimary, true), isNull(accounts.deletedAt)))
    .get();
}

/** Per-account flows of non-deleted transactions up to `asOf` (inclusive), in one query. */
export function accountFlows(db: AppDb, asOf?: LocalDateTime): Map<string, AccountFlows> {
  const live = and(isNull(transactions.deletedAt), asOf ? lte(transactions.occurredAt, asOf) : undefined);
  const outgoing = db
    .select({
      accountId: transactions.accountId,
      incomes: sql<number>`coalesce(sum(case when ${transactions.type} = 'income' then ${transactions.amount} end), 0)`,
      expenses: sql<number>`coalesce(sum(case when ${transactions.type} = 'expense' then ${transactions.amount} end), 0)`,
      transfersOut: sql<number>`coalesce(sum(case when ${transactions.type} = 'transfer' then ${transactions.amount} end), 0)`,
      fees: sql<number>`coalesce(sum(case when ${transactions.type} = 'transfer' then ${transactions.fee} end), 0)`,
    })
    .from(transactions)
    .where(live)
    .groupBy(transactions.accountId)
    .all();
  const incoming = db
    .select({
      accountId: transactions.toAccountId,
      transfersIn: sql<number>`coalesce(sum(${transactions.amount}), 0)`,
    })
    .from(transactions)
    .where(and(live, eq(transactions.type, 'transfer')))
    .groupBy(transactions.toAccountId)
    .all();

  const flows = new Map<string, AccountFlows>();
  const get = (id: string) => {
    let f = flows.get(id);
    if (!f) flows.set(id, (f = { incomes: 0, expenses: 0, transfersOut: 0, fees: 0, transfersIn: 0 }));
    return f;
  };
  for (const row of outgoing) Object.assign(get(row.accountId), { ...row, accountId: undefined });
  for (const row of incoming) if (row.accountId) get(row.accountId).transfersIn = row.transfersIn;
  return flows;
}

/**
 * Live accounts with their balance up to `asOf` (default: now, so future-dated transactions such
 * as installments already written do not count yet), ordered by group then account.
 */
export function listAccountsWithBalances(db: AppDb, asOf: LocalDateTime = nowLocal()): AccountWithBalance[] {
  const rows = db
    .select({ account: accounts, groupType: accountGroups.type, groupName: accountGroups.name })
    .from(accounts)
    .innerJoin(accountGroups, eq(accounts.groupId, accountGroups.id))
    .where(isNull(accounts.deletedAt))
    .orderBy(asc(accountGroups.sortOrder), asc(accounts.sortOrder), asc(accounts.name))
    .all();
  const flows = accountFlows(db, asOf);
  return rows.map(({ account, groupType, groupName }) => ({
    ...account,
    groupType,
    groupName,
    balance: accountBalance(account.initialBalance, flows.get(account.id)),
  }));
}

/** Balance up to `asOf` (default: now). */
export function accountBalanceOf(db: AppDb, id: string, asOf: LocalDateTime = nowLocal()): Bani {
  const account = getAccount(db, id);
  if (!account) return 0;
  return accountBalance(account.initialBalance, accountFlows(db, asOf).get(id));
}

/** Patrimoniu net over accounts included in totals. */
export function netWorthOf(db: AppDb, asOf: LocalDateTime = nowLocal()): NetWorth {
  return netWorth(
    listAccountsWithBalances(db, asOf)
      .filter((a) => a.includeInTotals)
      .map((a) => a.balance),
  );
}
