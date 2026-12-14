// Draws assets/images/wallet/*.webp with headless Chrome. Colours are in art.html.
// Usage: node scripts/wallet-art/render.mjs [name …]   (set CHROME if it isn't found)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const all = ['cover-cognac', 'photo-cognac', 'base-cognac', 'pouch-cognac', 'cover-forest', 'photo-forest', 'base-forest', 'pouch-forest', 'card-green', 'card-steel', 'card-gold', 'card-blue', 'card-teal', 'card-wine', 'card-copper', 'sheen'];
const names = process.argv.length > 2 ? process.argv.slice(2) : all;
const profile = mkdtempSync(join(tmpdir(), 'wallet-art-'));
for (const name of names) {
  const page = new URL(`art.html#${name}`, import.meta.url).href;
  const args = ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--dump-dom', page];
  const dom = execFileSync(chrome, args, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const data = dom.match(/DATA([A-Za-z0-9+/=]{100,})END/)?.[1];
  if (!data) throw new Error(`Could not draw ${name}`);
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(fileURLToPath(new URL(`../../assets/images/wallet/${name}.webp`, import.meta.url)), bytes);
  console.log(name, Math.round(bytes.length / 1024), 'KB');
}
