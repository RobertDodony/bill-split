import { ReceiptScanner, type NativeFrame, type NativeTextLine } from '@/modules/receipt-scanner';
import { recognizeText } from '@/services/ocr';

const native = jest.mocked(ReceiptScanner.recognizeText);

const frame = (left: number, top: number, right: number, bottom: number): NativeFrame => ({
  left,
  top,
  right,
  bottom,
});

const line = (text: string, lineFrame: NativeFrame | null): NativeTextLine => ({
  text,
  frame: lineFrame,
});

describe('recognizeText', () => {
  it('returns every line with its bounding box', async () => {
    native.mockResolvedValue([
      line('KENYÉR', frame(10, 20, 110, 50)),
      line('599', frame(300, 22, 340, 52)),
      line('ÖSSZESEN', frame(10, 80, 70, 105)),
    ]);

    const lines = await recognizeText('file:///documents/receipts/1.jpg');

    expect(native).toHaveBeenCalledWith('file:///documents/receipts/1.jpg');
    expect(lines).toEqual([
      { text: 'KENYÉR', top: 20, left: 10, bottom: 50, right: 110 },
      { text: '599', top: 22, left: 300, bottom: 52, right: 340 },
      { text: 'ÖSSZESEN', top: 80, left: 10, bottom: 105, right: 70 },
    ]);
  });

  it('skips lines without a usable bounding box', async () => {
    native.mockResolvedValue([
      line('no box', null),
      line('empty', frame(0, 0, 0, 0)),
      line('flat', frame(10, 10, 50, 10)),
      line('ok', frame(0, 0, 10, 10)),
    ]);

    expect((await recognizeText('file:///r.jpg')).map((l) => l.text)).toEqual(['ok']);
  });

  it('returns no lines when no text is found', async () => {
    native.mockResolvedValue([]);

    expect(await recognizeText('file:///blank.jpg')).toEqual([]);
  });

  it('fails when recognition fails', async () => {
    native.mockRejectedValue(new Error('Could not open file:///broken.jpg'));

    await expect(recognizeText('file:///broken.jpg')).rejects.toThrow('Could not open');
  });
});
