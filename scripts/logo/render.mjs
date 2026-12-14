// Makes every logo file in assets/images from source.png, with headless Chrome.
// Usage: node scripts/logo/render.mjs   (set CHROME if it isn't found)
// The picture is a screenshot of a rounded badge, so BADGE says where the badge is.
// Anything outside it is filled with the nearest colour from the badge's edge.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
/** Badge square and corner radius in source pixels. Its top edge is cut off in the picture, so y is negative. */
const BADGE = { x: 9, y: -11, size: 587, radius: 160, inset: 4 };

// scale: how much of the output the badge covers. round: cut to the badge's rounded shape.
const FILES = [
  { name: 'icon.png', size: 1024, scale: 1 },
  // Android crops to the middle two thirds, in whatever shape the phone uses.
  { name: 'android-icon-foreground.png', size: 1024, scale: 0.68 },
  // One-colour icon for Android's themed icons: just the ink lines.
  { name: 'android-icon-monochrome.png', size: 1024, scale: 0.62, ink: true },
  { name: 'splash-icon.png', size: 600, scale: 1, round: true },
  { name: 'favicon.png', size: 96, scale: 1, round: true },
  { name: 'logo.webp', size: 384, scale: 1 },
];

function draw(BADGE, FILES, src) {
  const img = new Image();
  img.onload = () => {
    const K = 2; // work at double size for smoother edges
    const big = document.createElement('canvas');
    big.width = img.width * K;
    big.height = img.height * K;
    const bx = big.getContext('2d');
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(img, 0, 0, big.width, big.height);
    const px = bx.getImageData(0, 0, big.width, big.height).data;
    const at = (x, y, c) => {
      x = Math.max(0, Math.min(big.width - 1.001, x * K));
      y = Math.max(0, Math.min(big.height - 1.001, y * K));
      const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * big.width + x0) * 4 + c, r = big.width * 4;
      return (px[i] * (1 - fx) + px[i + 4] * fx) * (1 - fy) + (px[i + r] * (1 - fx) + px[i + r + 4] * fx) * fy;
    };
    const { size, radius, inset } = BADGE;
    const lo = radius, hi = size - radius, reach = radius - inset;
    const out = {};
    for (const f of FILES) {
      const S = 2, n = f.size * S; // draw at double size, then shrink
      const c = document.createElement('canvas');
      c.width = c.height = n;
      const cx = c.getContext('2d');
      const im = cx.createImageData(n, n);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          let u = ((i + 0.5) / n - 0.5) / f.scale * size + size / 2;
          let v = ((j + 0.5) / n - 0.5) / f.scale * size + size / 2;
          // Pull points outside the rounded badge back to its edge.
          const ax = Math.max(lo, Math.min(hi, u)), ay = Math.max(lo, Math.min(hi, v));
          const d = Math.hypot(u - ax, v - ay);
          const inside = d <= radius;
          if (d > reach) { u = ax + (u - ax) / d * reach; v = ay + (v - ay) / d * reach; }
          // The missing strip at the top.
          v = Math.max(v, -BADGE.y + 2);
          const o = (j * n + i) * 4;
          const rgb = [0, 1, 2].map((k) => at(BADGE.x + u, BADGE.y + v, k));
          if (f.ink) {
            im.data[o] = im.data[o + 1] = im.data[o + 2] = 255;
            im.data[o + 3] = inside ? Math.max(0, Math.min(1, (62 - Math.max(...rgb)) / 24)) * 255 : 0;
          } else {
            im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2];
            im.data[o + 3] = f.round && !inside ? 0 : 255;
          }
        }
      cx.putImageData(im, 0, 0);
      const s = document.createElement('canvas');
      s.width = s.height = f.size;
      const sx = s.getContext('2d');
      sx.imageSmoothingQuality = 'high';
      sx.drawImage(c, 0, 0, f.size, f.size);
      out[f.name] = s.toDataURL(f.name.endsWith('webp') ? 'image/webp' : 'image/png', 0.92).split(',')[1];
    }
    document.body.textContent = 'DATA' + JSON.stringify(out) + 'END';
  };
  img.src = src;
}

const dir = mkdtempSync(join(tmpdir(), 'logo-'));
const source = readFileSync(new URL('source.png', import.meta.url)).toString('base64');
const page = join(dir, 'page.html');
writeFileSync(
  page,
  `<body><script>(${draw})(${JSON.stringify(BADGE)},${JSON.stringify(FILES)},'data:image/png;base64,${source}')</script></body>`,
);
const dom = execFileSync(
  chrome,
  ['--headless=new', '--disable-gpu', `--user-data-dir=${join(dir, 'profile')}`, '--virtual-time-budget=60000', '--dump-dom', pathToFileURL(page).href],
  { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] },
).toString();
const data = dom.match(/DATA(\{[^<]*?\})END/)?.[1];
if (!data) throw new Error('Could not draw the logo');
for (const [name, b64] of Object.entries(JSON.parse(data))) {
  const bytes = Buffer.from(b64, 'base64');
  writeFileSync(fileURLToPath(new URL(`../../assets/images/${name}`, import.meta.url)), bytes);
  console.log(name, Math.round(bytes.length / 1024), 'KB');
}
