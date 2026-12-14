import type { ReadLines } from '@/lib/reference';

export const CAN_READ_TEXT = true;

/**
 * The text in each picture. It's read right here in the browser: the picture
 * isn't sent anywhere. The reader's files are in public/scan (scripts/scan).
 */
export async function readText(pictures: string[]): Promise<ReadLines[]> {
  const { createWorker, OEM } = await import('tesseract.js');
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: '/scan/worker.min.js',
    corePath: '/scan/core.wasm.js',
    langPath: '/scan',
    workerBlobURL: false,
  });
  try {
    const results: ReadLines[] = [];
    for (const picture of pictures) {
      const { data } = await worker.recognize(picture, {}, { blocks: true });
      const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines);
      // Top to bottom; a label and its number can be in separate blocks side by side.
      const rows: { y: number; height: number; words: { text: string; confidence: number; x: number }[] }[] = [];
      for (const line of lines) {
        const y = (line.bbox.y0 + line.bbox.y1) / 2;
        const height = line.bbox.y1 - line.bbox.y0;
        const words = line.words.map((w) => ({ text: w.text, confidence: w.confidence, x: w.bbox.x0 }));
        const row = rows.find((r) => Math.abs(r.y - y) < Math.min(r.height, height) / 2);
        if (row) row.words.push(...words);
        else rows.push({ y, height, words });
      }
      rows.sort((a, b) => a.y - b.y);
      results.push(rows.map((r) => r.words.sort((a, b) => a.x - b.x)));
    }
    return results;
  } finally {
    await worker.terminate();
  }
}
