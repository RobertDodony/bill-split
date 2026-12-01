import { ReceiptScanner } from '@/modules/receipt-scanner';
import type { OcrLine } from '@/types/ocr';

/**
 * Runs on-device ML Kit text recognition (Latin script) and returns every line with its bounding
 * box, in pixels of the upright image: EXIF rotation is applied before recognition.
 *
 * `uri` must be a local `file://` URI.
 */
export const recognizeText = async (uri: string): Promise<OcrLine[]> => {
  const lines: OcrLine[] = [];
  for (const { text, frame } of await ReceiptScanner.recognizeText(uri)) {
    // The parser places lines by their box, so a line without a usable one is no help.
    if (!frame || frame.right <= frame.left || frame.bottom <= frame.top) {
      continue;
    }
    lines.push({ text, ...frame });
  }
  return lines;
};
