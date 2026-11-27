import { and, asc, eq, isNull, lte } from 'drizzle-orm';

import { accounts, categories, recurringRules, type RecurringRuleRow } from '@/db/schema';
import type { AppDb } from '@/db/types';
import { combine, datePart, timePart, type LocalDate, type LocalDateTime } from '@/domain/dates';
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

function createOccurrences(db: AppDb, rule: RecurringRuleRow, today: LocalDate): number {
  const template = parseTemplate(rule.templateJson);
  if (!template) return 0;
  const { dates, nextRunAt } = dueOccurrences(schedule(rule), today);
  const { time, ...input } = template;
  for (const date of dates) {
    insertTransaction(db, { ...input, occurredAt: combine(date, time), recurringRuleId: rule.id });
  }
  db.update(recurringRules)
    .set({ nextRunAt, active: nextRunAt !== null, updatedAt: nowUtc() })
    .where(eq(recurringRules.id, rule.id))
    .run();
  return dates.length;
}

/**
 * Saves the first transaction and a rule that repeats it. `installments` counts the first one
 * ("în 6 rate" = this one + 5 more). Occurrences already due (a backdated start) are created
 * at once. Returns the first transaction's id.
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

/** Creates every transaction due up to `today` (app start and resume). Returns how many. */
export function runDueRecurring(db: AppDb, today: LocalDate): number {
  const due = db
    .select()
    .from(recurringRules)
    .where(
      and(
        eq(recurringRules.active, true),
        isNull(recurringRules.deletedAt),
        lte(recurringRules.nextRunAt, today),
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

/** "Oprește repetarea": keeps the transactions already created, stops new ones. */
export function stopRecurring(db: AppDb, id: string): void {
  db.update(recurringRules)
    .set({ active: false, nextRunAt: null, updatedAt: nowUtc() })
    .where(eq(recurringRules.id, id))
    .run();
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

/** Active rules for the Recurente screen, soonest first, with their next 30 days. */
export function listRecurring(db: AppDb, today: LocalDate, until: LocalDate): RecurringItem[] {
  const rules = db
    .select()
    .from(recurringRules)
    .where(and(eq(recurringRules.active, true), isNull(recurringRules.deletedAt)))
    .orderBy(asc(recurringRules.nextRunAt))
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

  return rules.flatMap((rule) => {
    const template = parseTemplate(rule.templateJson);
    if (!template || !rule.nextRunAt) return [];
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
        nextRunAt: rule.nextRunAt,
        installment:
          rule.installmentsTotal !== null
            ? { next: occurrenceIndex(schedule(rule), rule.nextRunAt) + 1, total: rule.installmentsTotal }
            : null,
        monthly: monthlyEquivalent(template.amount, rule.frequency),
        upcoming: upcomingOccurrences(schedule(rule), until).map((d) => combine(d, template.time)),
      },
    ];
  });
}

/** Expense rules' average cost per month ("Plăți recurente: 1.874 lei / lună"). */
export function monthlyRecurringTotal(items: readonly RecurringItem[]): Bani {
  return items.filter((i) => i.type === 'expense').reduce((s, i) => s + i.monthly, 0);
}
