/**
 * Drizzle schema. Money columns are integer bani. `occurred_at` is a local
 * "YYYY-MM-DDTHH:mm" string; created/updated/deleted timestamps are UTC ISO strings.
 * Every table soft-deletes with `deleted_at` so undo and restore are possible.
 */
import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: text('created_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  deletedAt: text('deleted_at'),
};

export const ACCOUNT_GROUP_TYPES = [
  'cash',
  'bank',
  'credit_card',
  'debit_card',
  'savings',
  'investment',
  'loan',
  'other',
] as const;
export type AccountGroupType = (typeof ACCOUNT_GROUP_TYPES)[number];

export const accountGroups = sqliteTable('account_groups', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: ACCOUNT_GROUP_TYPES }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  ...timestamps,
});

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    groupId: text('group_id')
      .notNull()
      .references(() => accountGroups.id),
    name: text('name').notNull(),
    emoji: text('emoji').notNull().default('💳'),
    color: text('color').notNull().default('#6C5CE7'),
    currency: text('currency').notNull().default('RON'),
    initialBalance: integer('initial_balance').notNull().default(0),
    isPrimary: integer('is_primary', { mode: 'boolean' }).notNull().default(false),
    includeInTotals: integer('include_in_totals', { mode: 'boolean' }).notNull().default(true),
    hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    description: text('description'),
    creditLimit: integer('credit_limit'),
    statementDay: integer('statement_day'),
    paymentDay: integer('payment_day'),
    paymentAccountId: text('payment_account_id').references((): AnySQLiteColumn => accounts.id),
    last4: text('last4'),
    goalAmount: integer('goal_amount'),
    ...timestamps,
  },
  (t) => [
    // At most one live primary account.
    uniqueIndex('accounts_one_primary')
      .on(t.isPrimary)
      .where(sql`is_primary = 1 AND deleted_at IS NULL`),
  ],
);

export const CATEGORY_KINDS = ['expense', 'income'] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    kind: text('kind', { enum: CATEGORY_KINDS }).notNull(),
    parentId: text('parent_id').references((): AnySQLiteColumn => categories.id),
    name: text('name').notNull(),
    emoji: text('emoji').notNull(),
    tint: text('tint').notNull().default('#F2F4F7'),
    color: text('color').notNull().default('#98A2B3'),
    sortOrder: integer('sort_order').notNull().default(0),
    archived: integer('archived', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (t) => [index('categories_parent').on(t.parentId)],
);

export const vendors = sqliteTable(
  'vendors',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** Lowercase, diacritics removed: the uniqueness and search key. */
    normalizedName: text('normalized_name').notNull(),
    lastCategoryId: text('last_category_id').references(() => categories.id),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: text('last_used_at'),
  },
  (t) => [uniqueIndex('vendors_normalized_name').on(t.normalizedName)],
);

export const TRANSACTION_TYPES = ['expense', 'income', 'transfer'] as const;

export const recurringRules = sqliteTable('recurring_rules', {
  id: text('id').primaryKey(),
  templateJson: text('template_json').notNull(),
  frequency: text('frequency', {
    enum: ['daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'month_end', 'yearly'],
  }).notNull(),
  interval: integer('interval').notNull().default(1),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  installmentsTotal: integer('installments_total'),
  nextRunAt: text('next_run_at'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: TRANSACTION_TYPES }).notNull(),
    amount: integer('amount').notNull(),
    accountId: text('account_id')
      .notNull()
      .references(() => accounts.id),
    toAccountId: text('to_account_id').references(() => accounts.id),
    fee: integer('fee').notNull().default(0),
    categoryId: text('category_id').references(() => categories.id),
    vendorId: text('vendor_id').references(() => vendors.id),
    note: text('note'),
    occurredAt: text('occurred_at').notNull(),
    receiptUri: text('receipt_uri'),
    recurringRuleId: text('recurring_rule_id').references(() => recurringRules.id),
    copiedFromId: text('copied_from_id').references((): AnySQLiteColumn => transactions.id),
    ...timestamps,
  },
  (t) => [
    index('transactions_occurred_at').on(t.occurredAt),
    index('transactions_account_occurred').on(t.accountId, t.occurredAt),
    index('transactions_to_account_occurred').on(t.toAccountId, t.occurredAt),
    index('transactions_category_occurred').on(t.categoryId, t.occurredAt),
  ],
);

export const budgets = sqliteTable(
  'budgets',
  {
    id: text('id').primaryKey(),
    /** null = the overall monthly budget. */
    categoryId: text('category_id').references(() => categories.id),
    amount: integer('amount').notNull(),
    period: text('period', { enum: ['month'] })
      .notNull()
      .default('month'),
    rollover: integer('rollover', { mode: 'boolean' }).notNull().default(false),
    ...timestamps,
  },
  (t) => [index('budgets_category').on(t.categoryId)],
);

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ...timestamps,
});

export const transactionTags = sqliteTable(
  'transaction_tags',
  {
    transactionId: text('transaction_id')
      .notNull()
      .references(() => transactions.id),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id),
  },
  (t) => [uniqueIndex('transaction_tags_pk').on(t.transactionId, t.tagId)],
);

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type AccountGroupRow = typeof accountGroups.$inferSelect;
export type AccountRow = typeof accounts.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type VendorRow = typeof vendors.$inferSelect;
export type TransactionRow = typeof transactions.$inferSelect;
export type BudgetRow = typeof budgets.$inferSelect;
export type RecurringRuleRow = typeof recurringRules.$inferSelect;
