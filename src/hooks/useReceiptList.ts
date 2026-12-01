import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { BackHandler } from 'react-native';

import { deleteReceipts, listAllItems, listReceipts } from '@/db/receipts';
import { listSettlements } from '@/db/settlements';
import { deleteReceiptImage } from '@/services/receiptImages';
import { groupHistory, type HistorySection } from '@/utils/history';

/**
 * The data behind the History tab: every saved receipt grouped into the open ones, then one
 * section per settlement, reloaded whenever the tab gains focus, plus the receipts selected for
 * deleting.
 */
export const useReceiptList = () => {
  const db = useSQLiteContext();
  const [sections, setSections] = useState<HistorySection[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const load = useCallback(
    () =>
      Promise.all([listReceipts(db), listAllItems(db), listSettlements(db)]).then(
        ([receipts, items, settlements]) => setSections(groupHistory(receipts, items, settlements))
      ),
    [db]
  );

  useFocusEffect(
    useCallback(() => {
      void load();
      // Leaving the tab ends a selection, so it isn't still there on return.
      return () => setSelectedIds([]);
    }, [load])
  );

  const selecting = selectedIds.length > 0;

  // While selecting, Android's back button ends the selection instead of leaving the tab.
  useFocusEffect(
    useCallback(() => {
      if (!selecting) {
        return undefined;
      }
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setSelectedIds([]);
        return true;
      });
      return () => subscription.remove();
    }, [selecting])
  );

  /** Adds the receipt to the selection, or takes it out if it's already in. */
  const toggleSelected = (id: number) => {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  /** Deletes the selected receipts with their items and photos, then reloads the list. */
  const deleteSelected = async () => {
    const photos = sections
      .flatMap((section) => section.data)
      .filter((receipt) => selectedIds.includes(receipt.id))
      .map((receipt) => receipt.image_uri);
    await deleteReceipts(db, selectedIds);
    for (const uri of photos) {
      deleteReceiptImage(uri);
    }
    setSelectedIds([]);
    await load();
  };

  return { sections, selectedIds, selecting, toggleSelected, clearSelection, deleteSelected };
};
