import { Alert } from 'react-native';

import { db } from '@/db/DatabaseProvider';
import { t } from '@/i18n';
import { deleteThisAndFollowing, undoDeleteFollowing } from '@/repositories/recurring';
import { deleteTransaction, getTransaction, restoreTransaction } from '@/repositories/transactions';
import type { ToastOptions } from '@/ui/Toast';

/**
 * Deletes a transaction with an Anulează toast. For an installment or a recurring series it first
 * asks: only this one, or this one and all the following ones (which also stops the series).
 */
export function deleteWithChoice(
  id: string,
  toast: (options: ToastOptions) => void,
  onDone?: () => void,
): void {
  const deleteOne = () => {
    deleteTransaction(db, id);
    toast({
      message: t('add.deleted'),
      actionLabel: t('add.undo'),
      onAction: () => restoreTransaction(db, id),
    });
    onDone?.();
  };
  const tx = getTransaction(db, id);
  if (!tx?.recurringRuleId) {
    deleteOne();
    return;
  }
  Alert.alert(t('delete.seriesTitle'), t('delete.seriesMessage'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('delete.onlyThis'), onPress: deleteOne },
    {
      text: t('delete.thisAndFollowing'),
      style: 'destructive',
      onPress: () => {
        const deleted = deleteThisAndFollowing(db, id);
        if (!deleted) return deleteOne();
        toast({
          message: t('delete.deletedMany', { count: deleted.ids.length }),
          actionLabel: t('add.undo'),
          onAction: () => undoDeleteFollowing(db, deleted),
        });
        onDone?.();
      },
    },
  ]);
}
