import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, Text, type AlertButton } from 'react-native';

import HistoryScreen from '@/app/(tabs)/history';
import { COLORS } from '@/constants/theme';
import { useReceiptList } from '@/hooks/useReceiptList';
import { CREATED_AT, makeReceiptSummary } from '@/test-utils/fixtures';
import type { HistorySection } from '@/utils/history';

jest.mock('@/hooks/useReceiptList');

const renderScreen = () =>
  renderRouter({ index: HistoryScreen, 'receipt/[id]': () => <Text>Receipt screen</Text> });

const section = (overrides: Partial<HistorySection> = {}): HistorySection => ({
  key: 'open',
  title: 'Open',
  summary: 'All square',
  data: [makeReceiptSummary({ id: 1 })],
  ...overrides,
});

/** Makes the hook return these sections and selection; returns the mocked hook result. */
const mockSections = (sections: HistorySection[], selectedIds: number[] = []) => {
  const list = {
    sections,
    selectedIds,
    selecting: selectedIds.length > 0,
    toggleSelected: jest.fn(),
    clearSelection: jest.fn(),
    deleteSelected: jest.fn().mockResolvedValue(undefined),
  };
  jest.mocked(useReceiptList).mockReturnValue(list);
  return list;
};

/** Three receipts, told apart by their time of day: receipt 1 at 01:00, 2 at 02:00, 3 at 03:00. */
const threeReceipts = () =>
  section({
    data: [3, 2, 1].map((id) =>
      makeReceiptSummary({ id, created_at: new Date(2026, 0, 5, id).getTime() })
    ),
  });

/** The history row of the receipt scanned at that hour (see `threeReceipts`). */
const row = (hour: number) => screen.getByRole('button', { name: new RegExp(`0${hour}:00`) });

describe('HistoryScreen', () => {
  it('lists the saved receipts', async () => {
    mockSections([
      section({
        data: [
          makeReceiptSummary({ id: 2, created_at: new Date(2026, 1, 1, 9, 30).getTime() }),
          makeReceiptSummary({ id: 1, created_at: CREATED_AT }),
        ],
      }),
    ]);

    await renderScreen();

    expect(screen.getByText('History')).toBeOnTheScreen();
    expect(screen.getByText('2026. 02. 01. 09:30')).toBeOnTheScreen();
    expect(screen.getByText('2026. 01. 05. 14:03')).toBeOnTheScreen();
  });

  it('groups the receipts under the open ones and each settlement', async () => {
    mockSections([
      section({ summary: 'K owes R 300' }),
      section({
        key: '1',
        title: 'Settled 2026. 11. 26.',
        summary: 'R paid K 1200',
        data: [makeReceiptSummary({ id: 2 })],
      }),
    ]);

    await renderScreen();

    expect(screen.getByText('Open')).toBeOnTheScreen();
    expect(screen.getByText('K owes R 300')).toBeOnTheScreen();
    expect(screen.getByText('Settled 2026. 11. 26.')).toBeOnTheScreen();
    expect(screen.getByText('R paid K 1200')).toBeOnTheScreen();
  });

  it('opens a receipt when it is pressed', async () => {
    mockSections([section({ data: [makeReceiptSummary({ id: 3 })] })]);
    await renderScreen();

    await fireEvent.press(screen.getByRole('button'));

    expect(screen).toHavePathname('/receipt/3');
    expect(screen.getByText('Receipt screen')).toBeOnTheScreen();
  });

  it('explains what to do when there are no receipts', async () => {
    mockSections([]);

    await renderScreen();

    expect(screen.getByText('No receipts yet. Scan one first.')).toBeOnTheScreen();
  });

  describe('selecting receipts', () => {
    it('selects a receipt on a long press', async () => {
      const list = mockSections([threeReceipts()]);
      await renderScreen();

      await fireEvent(row(2), 'longPress');

      expect(list.toggleSelected).toHaveBeenCalledWith(2);
      expect(screen).toHavePathname('/');
    });

    it('shows how many are selected in place of the title, and ticks them', async () => {
      mockSections([threeReceipts()], [1, 3]);
      await renderScreen();

      expect(screen.getByText('2 selected')).toBeOnTheScreen();
      expect(screen.queryByText('History')).not.toBeOnTheScreen();
      expect(row(1)).toBeSelected();
      expect(row(2)).not.toBeSelected();
      expect(row(3)).toBeSelected();
    });

    it('ticks a receipt on a tap while selecting, instead of opening it', async () => {
      const list = mockSections([threeReceipts()], [1]);
      await renderScreen();

      await fireEvent.press(row(2));

      expect(list.toggleSelected).toHaveBeenCalledWith(2);
      expect(screen).toHavePathname('/');
    });

    it('cancels the selection', async () => {
      const list = mockSections([threeReceipts()], [1]);
      await renderScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Cancel selection' }));

      expect(list.clearSelection).toHaveBeenCalled();
    });
  });

  describe('deleting the selected receipts', () => {
    let alert: jest.SpyInstance;

    beforeEach(() => {
      alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    });

    afterEach(() => alert.mockRestore());

    const alertButton = (text: string): AlertButton =>
      (alert.mock.lastCall[2] as AlertButton[]).find((b) => b.text === text)!;

    const pressDelete = () =>
      fireEvent.press(screen.getByRole('button', { name: 'Delete selected receipts' }));

    it('has a red Delete button while selecting', async () => {
      mockSections([threeReceipts()], [1]);
      await renderScreen();

      expect(screen.getByText('Delete')).toHaveStyle({ color: COLORS.error });
    });

    it('asks for confirmation first', async () => {
      const list = mockSections([threeReceipts()], [1, 2]);
      await renderScreen();

      await pressDelete();

      expect(alert).toHaveBeenCalledWith(
        'Delete 2 receipts?',
        expect.any(String),
        expect.any(Array)
      );
      expect(alertButton('Cancel').style).toBe('cancel');
      expect(list.deleteSelected).not.toHaveBeenCalled();
    });

    it('asks about a single receipt in the singular', async () => {
      mockSections([threeReceipts()], [2]);
      await renderScreen();

      await pressDelete();

      expect(alert).toHaveBeenCalledWith('Delete receipt?', expect.any(String), expect.any(Array));
    });

    it('deletes them when confirmed', async () => {
      const list = mockSections([threeReceipts()], [1, 2]);
      await renderScreen();
      await pressDelete();

      await act(async () => {
        await alertButton('Delete').onPress?.();
      });

      expect(list.deleteSelected).toHaveBeenCalled();
    });
  });
});
