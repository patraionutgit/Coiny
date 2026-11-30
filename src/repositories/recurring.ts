import { and, eq, gt, gte, isNull, lte } from 'drizzle-orm';

import { accounts, categories, recurringRules, transactions, type RecurringRuleRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import {
  addDays,
  combine,
  datePart,
  nowLocal,
  timePart,
  type LocalDate,
  type LocalDateTime,
} from '@/domain/dates';
import type { Bani } from '@/domain/money';
import {
  dueOccurrences,
  monthlyEquivalent,
  occurrence,
  occurrenceIndex,
  upcomingOccurrences,
  type Frequency,
  type RuleSchedule,
} from '@/domain/recurrence';
import type { TransactionType } from '@/domain/transfers';
import { newId, nowUtc } from '@/utils/id';

import { insertTransaction, TransactionValidationError, type TransactionInput } from './transactions';

/** What each generated transaction copies (stored as JSON in `template_json`). */
type Template = Omit<TransactionInput, 'occurredAt' | 'recurringRuleId'> & { time: string };

function toTemplate(input: TransactionInput): Template {
  const { occurredAt, recurringRuleId: _ignored, ...rest } = input;
  return { ...rest, time: timePart(occurredAt) };
}

function parseTemplate(json: string): Template | null {
  try {
    return JSON.parse(json) as Template;
  } catch {
    return null;
  }
}

function schedule(rule: RecurringRuleRow): RuleSchedule {
  return {
    startDate: rule.startDate,
    frequency: rule.frequency,
    nextRunAt: rule.nextRunAt,
    installmentsTotal: rule.installmentsTotal,
    endDate: rule.endDate,
  };
}

/** Installments are all written at once (future months included) so they can be planned for. */
const isInstallments = (rule: RecurringRuleRow) => rule.installmentsTotal !== null;

/**
 * Open-ended series are written this many days ahead, so an upcoming bill shows under
 * Upcoming and its amount can be corrected before it is due (the gas bill placeholder).
 */
export const AHEAD_DAYS = 31;

function createOccurrences(db: AppDb, rule: RecurringRuleRow, today: LocalDate): number {
  const template = parseTemplate(rule.templateJson);
  if (!template) return 0;
  const horizon = isInstallments(rule) ? '9999-12-31' : addDays(today, AHEAD_DAYS);
  const { dates, nextRunAt } = dueOccurrences(schedule(rule), horizon);
  const { time, ...input } = template;
  for (const date of dates) {
    insertTransaction(db, { ...input, occurredAt: combine(date, time), recurringRuleId: rule.id });
  }
  db.update(recurringRules)
    // An installment plan stays listed (active) after all its rows exist; nothing is left to run.
    .set({ nextRunAt, active: isInstallments(rule) || nextRunAt !== null, updatedAt: nowUtc() })
    .where(eq(recurringRules.id, rule.id))
    .run();
  return dates.length;
}

/**
 * Saves the first transaction and a rule that repeats it. `installments` counts the first one
 * (6 installments = this one + 5 more) and creates every installment right away, future months
 * included. Without installments, occurrences up to AHEAD_DAYS from today are created at once
 * (a backdated start included) and later ones as the days pass. Returns the first
 * transaction's id.
 */
export function createRecurring(
  db: AppDb,
  input: TransactionInput,
  frequency: Frequency,
  installments: number | null,
  today: LocalDate,
): string {
  if (installments !== null && (!Number.isInteger(installments) || installments < 2)) {
    throw new TransactionValidationError('Installments must be at least 2');
  }
  const ruleId = newId();
  const startDate = datePart(input.occurredAt);
  let firstId = '';
  db.transaction((tx) => {
    tx.insert(recurringRules)
      .values({
        id: ruleId,
        templateJson: JSON.stringify(toTemplate(input)),
        frequency,
        startDate,
        installmentsTotal: installments,
        nextRunAt: occurrence(startDate, frequency, 1),
      })
      .run();
    firstId = insertTransaction(tx, { ...input, recurringRuleId: ruleId });
    const rule = tx.select().from(recurringRules).where(eq(recurringRules.id, ruleId)).get();
    if (rule) createOccurrences(tx, rule, today);
  });
  return firstId;
}

/**
 * Creates every transaction due up to AHEAD_DAYS from `today` (app start and resume).
 * Returns how many.
 */
export function runDueRecurring(db: AppDb, today: LocalDate): number {
  const due = db
    .select()
    .from(recurringRules)
    .where(
      and(
        eq(recurringRules.active, true),
        isNull(recurringRules.deletedAt),
        lte(recurringRules.nextRunAt, addDays(today, AHEAD_DAYS)),
      ),
    )
    .all();
  if (due.length === 0) return 0;
  let created = 0;
  db.transaction((tx) => {
    for (const rule of due) created += createOccurrences(tx, rule, today);
  });
  return created;
}

/**
 * Stop repeating: keeps the transactions up to today, stops new ones. For installments
 * (already written ahead), the future ones are removed.
 */
export function stopRecurring(db: AppDb, id: string, today: LocalDate = datePart(nowLocal())): void {
  db.transaction((tx) => {
    tx.update(recurringRules)
      .set({ active: false, nextRunAt: null, updatedAt: nowUtc() })
      .where(eq(recurringRules.id, id))
      .run();
    tx.update(transactions)
      .set({ deletedAt: nowUtc() })
      .where(
        and(
          eq(transactions.recurringRuleId, id),
          isNull(transactions.deletedAt),
          gt(transactions.occurredAt, `${today}T23:59`),
        ),
      )
      .run();
  });
}

/** 1-based number of an installment from its date (installment 2 of 3), or null. */
export function installmentNumber(
  rule: RecurringRuleRow,
  date: LocalDate,
): { n: number; total: number } | null {
  if (rule.installmentsTotal === null) return null;
  const n = occurrenceIndex(schedule(rule), date) + 1;
  return n <= rule.installmentsTotal ? { n, total: rule.installmentsTotal } : null;
}

export function getRecurringRule(db: AppDb, id: string): RecurringRuleRow | undefined {
  return db.select().from(recurringRules).where(eq(recurringRules.id, id)).get();
}

export type RecurringItem = {
  id: string;
  type: TransactionType;
  amount: Bani;
  frequency: Frequency;
  title: string;
  emoji: string;
  color: string;
  tint: string;
  accountName: string;
  nextRunAt: LocalDate;
  /** 1-based number of the next occurrence and the total, when it is paid in installments. */
  installment: { next: number; total: number } | null;
  monthly: Bani;
  upcoming: LocalDateTime[];
};

/** Active rules for the Recurring screen, soonest first, with their next 30 days. */
export function listRecurring(db: AppDb, today: LocalDate, until: LocalDate): RecurringItem[] {
  const rules = db
    .select()
    .from(recurringRules)
    .where(and(eq(recurringRules.active, true), isNull(recurringRules.deletedAt)))
    .all();
  const accountById = new Map(
    db
      .select()
      .from(accounts)
      .all()
      .map((a) => [a.id, a]),
  );
  const categoryById = new Map(
    db
      .select()
      .from(categories)
      .all()
      .map((c) => [c.id, c]),
  );

  return rules
    .flatMap((rule) => {
      const template = parseTemplate(rule.templateJson);
      if (!template) return [];
      // Occurrences are written ahead: the next one is the first dated after today.
      if (rule.nextRunAt === null && !isInstallments(rule)) return [];
      const index = occurrenceIndex(schedule(rule), addDays(today, 1));
      if (rule.installmentsTotal !== null && index >= rule.installmentsTotal) return [];
      const nextRunAt = occurrence(rule.startDate, rule.frequency, index);
      if (rule.endDate !== null && nextRunAt > rule.endDate) return [];
      const sched = { ...schedule(rule), nextRunAt };
      const category = template.categoryId ? categoryById.get(template.categoryId) : undefined;
      const parent = category?.parentId ? categoryById.get(category.parentId) : undefined;
      const top = parent ?? category;
      const account = accountById.get(template.accountId);
      const toAccount = template.toAccountId ? accountById.get(template.toAccountId) : undefined;
      const title =
        template.type === 'transfer'
          ? `${account?.name ?? ''} → ${toAccount?.name ?? ''}`
          : (template.vendorName ?? template.note ?? category?.name ?? '');
      return [
        {
          id: rule.id,
          type: template.type,
          amount: template.amount,
          frequency: rule.frequency,
          title,
          emoji: template.type === 'transfer' ? '⇄' : (top?.emoji ?? '📦'),
          color: top?.color ?? '#2E90FA',
          tint: top?.tint ?? '#E4EFFF',
          accountName: account?.name ?? '',
          nextRunAt,
          installment:
            rule.installmentsTotal !== null
              ? { next: occurrenceIndex(sched, nextRunAt) + 1, total: rule.installmentsTotal }
              : null,
          monthly: monthlyEquivalent(template.amount, rule.frequency),
          upcoming: upcomingOccurrences(sched, until).map((d) => combine(d, template.time)),
        },
      ];
    })
    .sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt));
}

/** Expense rules' average cost per month (e.g. recurring payments: 1.874 lei a month). */
export function monthlyRecurringTotal(items: readonly RecurringItem[]): Bani {
  return items.filter((i) => i.type === 'expense').reduce((s, i) => s + i.monthly, 0);
}

export type DeletedSeries = {
  ids: string[];
  ruleId: string;
  previous: { active: boolean; nextRunAt: LocalDate | null };
};

/**
 * Delete this and the following ones ("Șterge și următoarele"): deletes this transaction and
 * every later one of its series (installments written ahead included) and stops the series.
 * Returns what is needed to undo.
 */
export function deleteThisAndFollowing(db: AppDb, transactionId: string): DeletedSeries | null {
  const tx = db.select().from(transactions).where(eq(transactions.id, transactionId)).get();
  if (!tx?.recurringRuleId) return null;
  const rule = getRecurringRule(db, tx.recurringRuleId);
  if (!rule) return null;
  const ruleId = rule.id;
  const ids = db
    .select({ id: transactions.id })
    .from(transactions)
    .where(
      and(
        eq(transactions.recurringRuleId, ruleId),
        isNull(transactions.deletedAt),
        gte(transactions.occurredAt, tx.occurredAt),
      ),
    )
    .all()
    .map((r) => r.id);
  db.transaction((t) => {
    for (const id of ids)
      t.update(transactions).set({ deletedAt: nowUtc() }).where(eq(transactions.id, id)).run();
    t.update(recurringRules)
      .set({ active: false, nextRunAt: null, updatedAt: nowUtc() })
      .where(eq(recurringRules.id, ruleId))
      .run();
  });
  return { ids, ruleId, previous: { active: rule.active, nextRunAt: rule.nextRunAt } };
}

/** Undo of deleteThisAndFollowing. */
export function undoDeleteFollowing(db: AppDb, deleted: DeletedSeries): void {
  db.transaction((t) => {
    for (const id of deleted.ids)
      t.update(transactions)
        .set({ deletedAt: null, updatedAt: nowUtc() })
        .where(eq(transactions.id, id))
        .run();
    t.update(recurringRules)
      .set({ ...deleted.previous, updatedAt: nowUtc() })
      .where(eq(recurringRules.id, deleted.ruleId))
      .run();
  });
}
