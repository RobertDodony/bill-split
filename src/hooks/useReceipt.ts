import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import * as receiptsDb from '@/db/receipts';
import * as splitsDb from '@/db/splits';
import { useReceiptScanner } from '@/hooks/useReceiptScanner';
import { deleteReceiptImage } from '@/services/receiptImages';
import type { ItemFields, Person, Receipt, ReceiptItem } from '@/types/receipt';
import { isReceiptComplete } from '@/utils/balance';
import { sumPrices } from '@/utils/price';
import { DEFAULT_SHARE, pickActiveItem, splitKey, summarizeSplit } from '@/utils/split';

/**
 * Loads one receipt with its items and exposes the edits the receipt screen can make, including
 * splitting the items between R and K one at a time.
 */
export const useReceipt = (receiptId: number) => {
  const db = useSQLiteContext();
  // The next receipt replaces this one, so Back from a run of receipts goes to the Scan tab.
  const scanner = useReceiptScanner({ replace: true });
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [splitMemory, setSplitMemory] = useState<ReadonlyMap<string, number>>(new Map());
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);

  useEffect(() => {
    void receiptsDb.getReceipt(db, receiptId).then(setReceipt);
    void receiptsDb.getItems(db, receiptId).then(setItems);
  }, [db, receiptId]);

  useEffect(() => {
    void splitsDb.getSplitMemory(db).then(setSplitMemory);
  }, [db]);

  const total = sumPrices(items);
  const split = summarizeSplit(items);
  /** The item whose split is being edited, or `null` when every item is split. */
  const activeItemId = pickActiveItem(items, selectedItemId);
  const paidBy = receipt?.paid_by ?? null;
  /** Has a payer and every item split: ready to move on to the next receipt. */
  const complete = receipt != null && isReceiptComplete({ paid_by: paidBy, items });

  /** The split an item's slider starts at: its own, else the one remembered for its name. */
  const initialShare = (item: ReceiptItem) =>
    item.r_share ?? splitMemory.get(splitKey(item.name)) ?? DEFAULT_SHARE;

  /** Saves an item's split, remembers it for the item's name and moves on to the next item. */
  const acceptSplit = async (itemId: number, share: number) => {
    const item = items.find((i) => i.id === itemId);
    if (!item) {
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, r_share: share } : i)));
    setSelectedItemId(null);
    const key = splitKey(item.name);
    if (key) {
      setSplitMemory((prev) => new Map(prev).set(key, share));
    }
    await splitsDb.saveItemSplit(db, itemId, item.name, share);
  };

  const setPaidBy = async (person: Person) => {
    setReceipt((prev) => prev && { ...prev, paid_by: person });
    await receiptsDb.setPaidBy(db, receiptId, person);
  };

  const updateItem = async (itemId: number, fields: ItemFields) => {
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...fields } : i)));
    await receiptsDb.updateItem(db, itemId, fields);
  };

  const deleteItem = async (itemId: number) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    await receiptsDb.deleteItem(db, itemId);
  };

  const addItem = async () => {
    const item = await receiptsDb.addItem(db, receiptId);
    setItems((prev) => [...prev, item]);
  };

  /** Deletes the receipt, its items and its stored photo. */
  const deleteReceipt = async () => {
    await receiptsDb.deleteReceipt(db, receiptId);
    deleteReceiptImage(receipt?.image_uri ?? null);
  };

  return {
    receipt,
    items,
    total,
    split,
    activeItemId,
    initialShare,
    acceptSplit,
    paidBy,
    setPaidBy,
    complete,
    /** Takes a photo of the next receipt and opens it in place of this one. */
    scanNext: scanner.takePhoto,
    /** True while the next receipt is being read. */
    scanning: scanner.busy,

    selectItem: setSelectedItemId,
    updateItem,
    deleteItem,
    addItem,
    deleteReceipt,
  };
};
