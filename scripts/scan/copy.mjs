// Copies the text reader (tesseract.js) that reads receipts into public/scan,
// so the app serves it itself. Run again after updating tesseract.js:
//   node scripts/scan/copy.mjs
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'public', 'scan');
mkdirSync(out, { recursive: true });
for (const [from, to] of [
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core.wasm.js'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
])
  copyFileSync(join(root, 'node_modules', from), join(out, to));
