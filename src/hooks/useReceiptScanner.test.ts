import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { useReceiptScanner } from '@/hooks/useReceiptScanner';
import { scanDocument } from '@/services/documentScanner';
import { scanReceipt, type ScanResult } from '@/services/scanReceipt';

const mockDb = { name: 'test-db' };

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('@/services/documentScanner');
jest.mock('@/services/scanReceipt');

const mockScanner = jest.mocked(scanDocument);
const mockScan = jest.mocked(scanReceipt);

const SCANNED = 'file:///cache/mlkit_docscan_ui_client/page.jpg';

describe('useReceiptScanner', () => {
  let alert: jest.SpyInstance;

  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockScanner.mockResolvedValue(SCANNED);
    mockScan.mockResolvedValue({ receiptId: 42, itemCount: 3 });
  });

  afterEach(() => alert.mockRestore());

  it('reads the scanned page and opens the new receipt', async () => {
    const { result } = await renderHook(() => useReceiptScanner());

    await act(() => result.current.scan());

    expect(mockScan).toHaveBeenCalledWith(mockDb, SCANNED);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/receipt/[id]',
      params: { id: '42' },
    });
    expect(alert).not.toHaveBeenCalled();
  });

  it('does nothing when the scanner is closed without a scan', async () => {
    mockScanner.mockResolvedValue(null);
    const { result } = await renderHook(() => useReceiptScanner());

    await act(() => result.current.scan());

    expect(mockScan).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
  });

  it('shows the error when the scanner cannot start', async () => {
    mockScanner.mockRejectedValue(new Error("The document scanner couldn't start"));
    const { result } = await renderHook(() => useReceiptScanner());

    await act(() => result.current.scan());

    expect(alert).toHaveBeenCalledWith(
      'Something went wrong',
      "The document scanner couldn't start"
    );
    expect(mockScan).not.toHaveBeenCalled();
    expect(result.current.busy).toBe(false);
  });

  it('opens the new receipt in place of the current screen with replace', async () => {
    const { result } = await renderHook(() => useReceiptScanner({ replace: true }));

    await act(() => result.current.scan());

    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/receipt/[id]',
      params: { id: '42' },
    });
    expect(router.push).not.toHaveBeenCalled();
  });

  describe('reading the scan', () => {
    it('is busy while the receipt is being read', async () => {
      let finish!: (result: ScanResult) => void;
      mockScan.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const { result } = await renderHook(() => useReceiptScanner());
      expect(result.current.busy).toBe(false);

      let scanning!: Promise<void>;
      await act(async () => {
        scanning = result.current.scan();
      });
      expect(result.current.busy).toBe(true);

      await act(async () => {
        finish({ receiptId: 1, itemCount: 1 });
        await scanning;
      });
      expect(result.current.busy).toBe(false);
    });

    it('still opens the receipt but warns when no items were found', async () => {
      mockScan.mockResolvedValue({ receiptId: 5, itemCount: 0 });
      const { result } = await renderHook(() => useReceiptScanner());

      await act(() => result.current.scan());

      expect(alert).toHaveBeenCalledWith('No items found', expect.any(String));
      expect(router.push).toHaveBeenCalledWith({ pathname: '/receipt/[id]', params: { id: '5' } });
    });

    it('shows the error and stays on the screen when reading fails', async () => {
      mockScan.mockRejectedValue(new Error('OCR failed'));
      const { result } = await renderHook(() => useReceiptScanner());

      await act(() => result.current.scan());

      expect(alert).toHaveBeenCalledWith('Something went wrong', 'OCR failed');
      expect(router.push).not.toHaveBeenCalled();
      expect(result.current.busy).toBe(false);
    });

    it('shows non-Error failures as text', async () => {
      mockScan.mockRejectedValue('disk full');
      const { result } = await renderHook(() => useReceiptScanner());

      await act(() => result.current.scan());

      expect(alert).toHaveBeenCalledWith('Something went wrong', 'disk full');
    });
  });
});
