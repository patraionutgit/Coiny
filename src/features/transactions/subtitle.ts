import { t } from '@/i18n';
import type { TransactionListItem } from '@/repositories/transactions';

/**
 * Row subtitle: the account name, or for transfers e.g. "Transfer din contul curent" (no time:
 * only the day matters).
 */
export function rowSubtitle(item: TransactionListItem): string {
  if (item.type === 'transfer') {
    return item.effect.direction === 'out'
      ? t('row.transferOut')
      : item.effect.direction === 'in'
        ? t('row.transferIn')
        : t('row.transfer');
  }
  return item.accountName;
}
