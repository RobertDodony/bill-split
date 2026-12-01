import { ReceiptScanner } from '@/modules/receipt-scanner';
import { scanDocument } from '@/services/documentScanner';

const native = jest.mocked(ReceiptScanner.scanDocument);

describe('scanDocument', () => {
  it('returns the scanned page', async () => {
    native.mockResolvedValue('file:///cache/mlkit_docscan/page.jpg');

    expect(await scanDocument()).toBe('file:///cache/mlkit_docscan/page.jpg');
  });

  it('returns null when the user backs out', async () => {
    native.mockResolvedValue(null);

    expect(await scanDocument()).toBeNull();
  });

  it('fails when the scanner cannot start', async () => {
    native.mockRejectedValue(new Error("The document scanner couldn't start: UNSUPPORTED"));

    await expect(scanDocument()).rejects.toThrow("couldn't start");
  });
});
