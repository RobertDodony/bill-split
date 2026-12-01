import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import { scanDocument } from '@/services/documentScanner';
import { scanReceipt } from '@/services/scanReceipt';

const showError = (e: unknown) => {
  Alert.alert('Something went wrong', e instanceof Error ? e.message : String(e));
};

export type ReceiptScannerOptions = {
  /**
   * Open the new receipt in place of the current screen instead of on top of it. Used when
   * scanning from a receipt, so a run of receipts doesn't pile up behind the Back button.
   */
  replace?: boolean;
};

/**
 * Receipt scanning: opens the document scanner (camera or gallery), reads the scanned page and
 * opens the new receipt when it's done.
 */
export const useReceiptScanner = ({ replace = false }: ReceiptScannerOptions = {}) => {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);

  const process = async (tempUri: string) => {
    setBusy(true);
    try {
      const { receiptId, itemCount } = await scanReceipt(db, tempUri);
      if (itemCount === 0) {
        Alert.alert(
          'No items found',
          'Could not read any items from this scan. You can add them by hand.'
        );
      }
      const href: Href = { pathname: '/receipt/[id]', params: { id: String(receiptId) } };
      if (replace) {
        router.replace(href);
      } else {
        router.push(href);
      }
    } catch (e) {
      showError(e);
    }
    // Not in a `finally`: the React Compiler can't compile one and would skip this whole hook.
    // The catch above handles every error, so this still always runs.
    setBusy(false);
  };

  const scan = async () => {
    let uri: string | null;
    try {
      uri = await scanDocument();
    } catch (e) {
      showError(e);
      return;
    }
    if (uri) {
      await process(uri);
    }
  };

  return { busy, scan };
};
