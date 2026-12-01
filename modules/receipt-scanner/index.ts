import { requireNativeModule } from 'expo';

/** A line's bounding box in pixels of the upright image. */
export type NativeFrame = { left: number; top: number; right: number; bottom: number };

/** One line as ML Kit returns it. `frame` is `null` when ML Kit couldn't place the line. */
export type NativeTextLine = { text: string; frame: NativeFrame | null };

type ReceiptScannerModule = {
  /** On-device ML Kit Text Recognition v2 (Latin script). `uri` must be a local URI. */
  recognizeText: (uri: string) => Promise<NativeTextLine[]>;
  /**
   * Opens ML Kit's document scanner for one page (camera or gallery import). Resolves with the
   * cropped JPEG's URI, or `null` when the user backs out. Rejects when the scanner can't start.
   */
  scanDocument: () => Promise<string | null>;
};

/** The Kotlin module in `android/`. Under Jest it's replaced by the mock in `jest/mocks.js`. */
export const ReceiptScanner = requireNativeModule<ReceiptScannerModule>('ReceiptScanner');
