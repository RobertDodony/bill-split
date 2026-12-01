import type { SQLiteDatabase } from 'expo-sqlite';

import type { ItemFields, Person, Receipt, ReceiptItem, ReceiptSummary } from '@/types/receipt';

export type NewReceipt = {
  imageUri: string | null;
  detectedTotal?: number;
  paidBy?: Person | null;
  items: ItemFields[];
};

/** Inserts a receipt and its items in one transaction and returns the new receipt id. */
export const createReceipt = async (db: SQLiteDatabase, data: NewReceipt): Promise<number> => {
  let id = 0;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      'INSERT INTO receipts (created_at, image_uri, detected_total, paid_by) VALUES (?, ?, ?, ?)',
      Date.now(),
      data.imageUri,
      data.detectedTotal ?? null,
      data.paidBy ?? null
    );
    id = res.lastInsertRowId;
    for (const [i, item] of data.items.entries()) {
      // Inserted one at a time inside the transaction, in item order.
      // oxlint-disable-next-line no-await-in-loop
      await db.runAsync(
        'INSERT INTO items (receipt_id, name, price, position) VALUES (?, ?, ?, ?)',
        id,
        item.name,
        item.price,
        i
      );
    }
  });
  return id;
};

/** All receipts, newest first, with their item count and item total. */
export const listReceipts = (db: SQLiteDatabase) => {
  return db.getAllAsync<ReceiptSummary>(`
    SELECT r.*, COUNT(i.id) AS item_count, ROUND(COALESCE(SUM(i.price), 0), 2) AS items_total
    FROM receipts r LEFT JOIN items i ON i.receipt_id = r.id
    GROUP BY r.id
    ORDER BY r.created_at DESC
  `);
};

export const getReceipt = (db: SQLiteDatabase, id: number) => {
  return db.getFirstAsync<Receipt>('SELECT * FROM receipts WHERE id = ?', id);
};

export const setPaidBy = async (db: SQLiteDatabase, receiptId: number, person: Person) => {
  await db.runAsync('UPDATE receipts SET paid_by = ? WHERE id = ?', person, receiptId);
};

/**
 * Who paid the most recent receipt that has a payer, or `null` if none does. New receipts start
 * with this payer, since the same person tends to pay several bills in a row.
 */
export const getLastPaidBy = async (db: SQLiteDatabase): Promise<Person | null> => {
  const row = await db.getFirstAsync<{ paid_by: Person }>(
    'SELECT paid_by FROM receipts WHERE paid_by IS NOT NULL ORDER BY created_at DESC, id DESC'
  );
  return row?.paid_by ?? null;
};

/** Deletes a receipt. Its items are removed by the `ON DELETE CASCADE` foreign key. */
export const deleteReceipt = async (db: SQLiteDatabase, id: number) => {
  await db.runAsync('DELETE FROM receipts WHERE id = ?', id);
};

/** Deletes several receipts and their items in one transaction, so it's all or nothing. */
export const deleteReceipts = async (db: SQLiteDatabase, ids: number[]) => {
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      // One statement per id keeps the `?` placeholders simple; the transaction makes it atomic.
      // oxlint-disable-next-line no-await-in-loop
      await db.runAsync('DELETE FROM receipts WHERE id = ?', id);
    }
  });
};

export const getItems = (db: SQLiteDatabase, receiptId: number) => {
  return db.getAllAsync<ReceiptItem>(
    'SELECT * FROM items WHERE receipt_id = ? ORDER BY position, id',
    receiptId
  );
};

/** Every item of every receipt, grouped by receipt and in item order. */
export const listAllItems = (db: SQLiteDatabase) => {
  return db.getAllAsync<ReceiptItem>('SELECT * FROM items ORDER BY receipt_id, position, id');
};

/** Appends an empty item to the end of a receipt and returns it. */
export const addItem = async (db: SQLiteDatabase, receiptId: number): Promise<ReceiptItem> => {
  const max = await db.getFirstAsync<{ pos: number | null }>(
    'SELECT MAX(position) AS pos FROM items WHERE receipt_id = ?',
    receiptId
  );
  const position = (max?.pos ?? -1) + 1;
  const res = await db.runAsync(
    'INSERT INTO items (receipt_id, name, price, position) VALUES (?, ?, ?, ?)',
    receiptId,
    '',
    0,
    position
  );
  return {
    id: res.lastInsertRowId,
    receipt_id: receiptId,
    name: '',
    price: 0,
    position,
    r_share: null,
  };
};

export const updateItem = async (db: SQLiteDatabase, id: number, fields: ItemFields) => {
  await db.runAsync(
    'UPDATE items SET name = ?, price = ? WHERE id = ?',
    fields.name,
    fields.price,
    id
  );
};

export const deleteItem = async (db: SQLiteDatabase, id: number) => {
  await db.runAsync('DELETE FROM items WHERE id = ?', id);
};
