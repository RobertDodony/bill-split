import { act, fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { DeviceEventEmitter, Pressable, Text } from 'react-native';

import { deleteReceipts, listAllItems, listReceipts } from '@/db/receipts';
import { listSettlements } from '@/db/settlements';
import { useReceiptList } from '@/hooks/useReceiptList';
import { deleteReceiptImage } from '@/services/receiptImages';
import { makeItem, makeReceiptSummary } from '@/test-utils/fixtures';

const mockDb = { name: 'test-db' };

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockDb }));
jest.mock('@/db/receipts');
jest.mock('@/db/settlements');
jest.mock('@/services/receiptImages');

const mockList = jest.mocked(listReceipts);

/** Shows each section as `title: receipt ids (summary)`. */
const Sections = () => {
  const { sections } = useReceiptList();
  return (
    <Text>
      {sections.length
        ? sections
            .map((s) => `${s.title}: ${s.data.map((r) => r.id).join(',')} (${s.summary})`)
            .join(' | ')
        : 'none'}
    </Text>
  );
};

/** Shows the listed and selected receipt ids, with buttons to change the selection. */
const Selection = () => {
  const { sections, selectedIds, selecting, toggleSelected, clearSelection, deleteSelected } =
    useReceiptList();
  const ids = sections.flatMap((s) => s.data).map((r) => r.id);
  return (
    <>
      <Text>{`listed ${ids.join(',') || 'none'}; selected ${selectedIds.join(',') || 'none'}`}</Text>
      <Text>{selecting ? 'Selecting' : 'Browsing'}</Text>
      {ids.map((id) => (
        <Pressable key={id} accessibilityRole="button" onPress={() => toggleSelected(id)}>
          <Text>{`Toggle ${id}`}</Text>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={clearSelection}>
        <Text>Clear</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void deleteSelected()}>
        <Text>Delete</Text>
      </Pressable>
    </>
  );
};

describe('useReceiptList', () => {
  beforeEach(() => {
    jest.mocked(listAllItems).mockResolvedValue([]);
    jest.mocked(listSettlements).mockResolvedValue([]);
  });

  it('loads and groups the receipts when the screen is focused', async () => {
    mockList.mockResolvedValue([
      makeReceiptSummary({ id: 2, paid_by: 'R', settlement_id: null }),
      makeReceiptSummary({ id: 1, paid_by: 'R', settlement_id: 1 }),
    ]);
    jest
      .mocked(listAllItems)
      .mockResolvedValue([
        makeItem({ id: 1, receipt_id: 1, price: 800, r_share: 50 }),
        makeItem({ id: 2, receipt_id: 2, price: 100, r_share: 0 }),
      ]);
    jest
      .mocked(listSettlements)
      .mockResolvedValue([{ id: 1, settled_at: new Date(2026, 10, 26).getTime() }]);

    await renderRouter({ index: Sections });

    expect(
      await screen.findByText('Open: 2 (K owes R 100) | Settled 2026. 11. 26.: 1 (K paid R 400)')
    ).toBeOnTheScreen();
    expect(mockList).toHaveBeenCalledWith(mockDb);
  });

  it('is empty until the receipts are loaded', async () => {
    mockList.mockReturnValue(new Promise(() => {}));

    await renderRouter({ index: Sections });

    expect(screen.getByText('none')).toBeOnTheScreen();
  });

  it('reloads when the screen is focused again', async () => {
    mockList.mockResolvedValue([makeReceiptSummary({ id: 1 })]);
    await renderRouter({ index: Sections, other: () => <Text>Other</Text> });
    await screen.findByText('Open: 1 (All square)');

    mockList.mockResolvedValue([makeReceiptSummary({ id: 2 }), makeReceiptSummary({ id: 1 })]);
    await testRouter.push('/other');
    await testRouter.back();

    expect(await screen.findByText('Open: 2,1 (All square)')).toBeOnTheScreen();
    expect(mockList).toHaveBeenCalledTimes(2);
  });

  describe('selection', () => {
    beforeEach(() => {
      mockList.mockResolvedValue([
        makeReceiptSummary({ id: 3, image_uri: 'file:///3.jpg' }),
        makeReceiptSummary({ id: 2, image_uri: null }),
        makeReceiptSummary({ id: 1, image_uri: 'file:///1.jpg' }),
      ]);
    });

    const renderLoaded = async () => {
      await renderRouter({ index: Selection, other: () => <Text>Other</Text> });
      await screen.findByText('listed 3,2,1; selected none');
    };

    it('toggles receipts in and out of the selection', async () => {
      await renderLoaded();

      expect(screen.getByText('Browsing')).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Toggle 1'));
      await fireEvent.press(screen.getByText('Toggle 3'));
      expect(screen.getByText('listed 3,2,1; selected 1,3')).toBeOnTheScreen();
      expect(screen.getByText('Selecting')).toBeOnTheScreen();

      await fireEvent.press(screen.getByText('Toggle 1'));
      await fireEvent.press(screen.getByText('Toggle 3'));
      expect(screen.getByText('listed 3,2,1; selected none')).toBeOnTheScreen();
      expect(screen.getByText('Browsing')).toBeOnTheScreen();
    });

    it("ends the selection on Android's back button and stays on the screen", async () => {
      await renderLoaded();
      await fireEvent.press(screen.getByText('Toggle 1'));

      await act(() => DeviceEventEmitter.emit('hardwareBackPress'));

      expect(screen.getByText('listed 3,2,1; selected none')).toBeOnTheScreen();
      expect(screen).toHavePathname('/');
    });

    it('clears the selection', async () => {
      await renderLoaded();
      await fireEvent.press(screen.getByText('Toggle 1'));

      await fireEvent.press(screen.getByText('Clear'));

      expect(screen.getByText('listed 3,2,1; selected none')).toBeOnTheScreen();
    });

    it('deletes the selected receipts and their photos, then reloads', async () => {
      await renderLoaded();
      await fireEvent.press(screen.getByText('Toggle 1'));
      await fireEvent.press(screen.getByText('Toggle 2'));
      mockList.mockResolvedValue([makeReceiptSummary({ id: 3, image_uri: 'file:///3.jpg' })]);

      await fireEvent.press(screen.getByText('Delete'));

      expect(await screen.findByText('listed 3; selected none')).toBeOnTheScreen();
      expect(deleteReceipts).toHaveBeenCalledWith(mockDb, [1, 2]);
      expect(jest.mocked(deleteReceiptImage).mock.calls).toEqual([[null], ['file:///1.jpg']]);
    });

    it('ends the selection when the screen loses focus', async () => {
      await renderLoaded();
      await fireEvent.press(screen.getByText('Toggle 1'));

      await testRouter.push('/other');
      await testRouter.back();

      expect(await screen.findByText('listed 3,2,1; selected none')).toBeOnTheScreen();
    });
  });
});
