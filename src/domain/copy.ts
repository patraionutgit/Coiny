import { combine, timePart, type LocalDate, type LocalDateTime } from './dates';

/** Copy to another day ("Copiază pe altă zi"): same time of day on the chosen date. */
export function copyOccurredAt(original: LocalDateTime, targetDate: LocalDate): LocalDateTime {
  return combine(targetDate, timePart(original));
}

/** Fields carried over by a copy: everything except id, date, receipt photo and timestamps. */
export function copyFields<T extends { occurredAt: LocalDateTime; receiptUri?: string | null; id: string }>(
  original: T,
  targetDate: LocalDate,
): Omit<T, 'id'> & { copiedFromId: string } {
  const { id, ...rest } = original;
  return {
    ...rest,
    occurredAt: copyOccurredAt(original.occurredAt, targetDate),
    receiptUri: null,
    copiedFromId: id,
  };
}
