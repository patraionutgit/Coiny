import { timePart } from '@/domain/dates';
import { t } from '@/i18n';
import type { TransactionListItem } from '@/repositories/transactions';

/** "Card · 19:00", or for transfers "Transfer din contul curent · 09:00". */
export function rowSubtitle(item: TransactionListItem): string {
  const time = timePart(item.occurredAt);
  if (item.type === 'transfer') {
    const label =
      item.effect.direction === 'out'
        ? t('row.transferOut')
        : item.effect.direction === 'in'
          ? t('row.transferIn')
          : t('row.transfer');
    return `${label} · ${time}`;
  }
  return `${item.accountName} · ${time}`;
}
