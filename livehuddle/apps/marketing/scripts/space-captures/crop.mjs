// node crop.mjs [name]
// Cuts each crop in crops.mjs out of its scene's PNGs (out/) and writes it to public/captures/ (the site's to
// liveworkspace/apps/site/public/captures/) as a light and a dark
// WebP at quality 75 (and a small copy where it has one), through the browser's own encoder (canvas.toBlob), so no
// image tool is needed. Prints each file's size.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { CROPS, SITE_CROPS } from './crops.mjs';
import { OUT, chromium } from './space.mjs';

const only = process.argv[2];
const DESTS = [
  [CROPS, new URL('../../public/captures/', import.meta.url).pathname],
  [
    SITE_CROPS,
    new URL('../../../../../liveworkspace/apps/site/public/captures/', import.meta.url).pathname,
  ],
];
const browser = await chromium.launch();
const page = await browser.newPage();

async function encode(b64, rect, width) {
  return page.evaluate(
    async ({ b64, rect, width }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const [x, y, w, h] = rect.map((v) => v * 2);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = Math.round((width * h) / w);
      const g = canvas.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.75));
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = '';
      for (let i = 0; i < buf.length; i += 0x8000)
        s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { b64: btoa(s), height: canvas.height };
    },
    { b64, rect, width },
  );
}

for (const [crops, dest] of DESTS) {
  mkdirSync(dest, { recursive: true });
  let total = 0;
  for (const [name, c] of Object.entries(crops)) {
    if (only && name !== only) continue;
    for (const theme of ['light', 'dark']) {
      const src = `${OUT}/${c.from}-${theme}.png`;
      if (!existsSync(src)) {
        console.log('missing', src);
        continue;
      }
      const png = readFileSync(src).toString('base64');
      for (const [width, suffix] of [[c.width, ''], ...(c.small ? [[c.small, '-800']] : [])]) {
        const { b64, height } = await encode(png, c.rect, width);
        const bytes = Buffer.from(b64, 'base64');
        writeFileSync(`${dest}/${name}-${theme}${suffix}.webp`, bytes);
        total += bytes.length;
        console.log(`${name}-${theme}${suffix}.webp ${width}x${height} ${bytes.length}`);
      }
    }
  }
  console.log(dest, 'total', total);
}
await browser.close();
