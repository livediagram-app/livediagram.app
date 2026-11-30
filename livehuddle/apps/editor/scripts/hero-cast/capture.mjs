#!/usr/bin/env node
// Draws the landing hero's pictures with Real 3D (./harness.ts): bundles the harness on its own with esbuild, serves
// it with the game characters beside it, and runs it in a headless Chromium. Reads a request (JSON: pieces, stills,
// zoom, ratio, scale, the stills' rows, quality) and writes the two atlases (furniture.webp, cast.webp) and
// atlas.json (where each piece and frame is, in CSS px). HERO_CAST_PNGS=1 also writes each picture as a PNG.
//
//   node scripts/hero-cast/capture.mjs <request.json> <out dir>
//
// The marketing site's generator (livehuddle/apps/marketing/scripts/hero-3d.mjs) writes the request from the hero's
// cast and packs the pictures into its atlases.

import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '../..');
const [requestPath, outDir] = process.argv.slice(2);
if (!requestPath || !outDir) {
  console.error('usage: capture.mjs <request.json> <out dir>');
  process.exit(1);
}
const request = JSON.parse(readFileSync(requestPath, 'utf8'));

const served = mkdtempSync(path.join(tmpdir(), 'hero-cast-'));
await build({
  entryPoints: [path.join(here, 'harness.ts')],
  bundle: true,
  format: 'esm',
  outfile: path.join(served, 'harness.js'),
  tsconfig: path.join(app, 'tsconfig.json'),
  define: { 'process.env.NODE_ENV': '"production"' },
  // Next fills the rest of process.env in; here nothing reads past an unset value.
  banner: { js: "globalThis.process ??= { env: { NODE_ENV: 'production' } };" },
  loader: { '.css': 'empty', '.svg': 'dataurl', '.png': 'dataurl' },
  logLevel: 'warning',
});
mkdirSync(path.join(served, 'characters'), { recursive: true });
for (const f of ['men.glb', 'women.glb'])
  copyFileSync(
    path.join(app, 'components/canvas/real-3d/characters', f),
    path.join(served, 'characters', f),
  );
writeFileSync(
  path.join(served, 'index.html'),
  '<!doctype html><meta charset="utf-8"><body><script type="module" src="./harness.js"></script></body>',
);

const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(served, name === '/' ? 'index.html' : name);
  try {
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[harness]', e.message));
  page.on(
    'console',
    (m) =>
      (m.type() === 'error' || process.env.HERO_CAST_DEBUG) &&
      console.error('[harness]', m.type(), m.text()),
  );
  page.on('requestfailed', (r) => console.error('[harness] failed', r.url()));
  page.on('response', (r) => r.status() >= 400 && console.error('[harness]', r.status(), r.url()));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => 'heroCast' in window, null, { timeout: 60_000 });
  const result = await page.evaluate(async (req) => {
    const cast = window.heroCast;
    const configs = new Map(req.stills.map((s) => [JSON.stringify(s.config), s.config]));
    for (const c of configs.values()) await cast.loadLook(c);
    const pieces = req.pieces.map((p) => cast.drawPiece(p, req.zoom, req.ratio));
    const stills = req.stills.map((s) => cast.drawStill(s, req.zoom, req.ratio, req.scale));
    const period = configs.size ? cast.walkPeriod([...configs.values()][0], req.scale) : 1;
    const packed = req.rows ? await cast.pack(pieces, stills, req.rows, req.quality ?? 0.9) : null;
    return { pieces, stills, period, packed };
  }, request);
  mkdirSync(outDir, { recursive: true });
  const png = (d) => {
    if (!d.png) throw new Error(`${d.key} drew nothing`);
    return Buffer.from(d.png.split(',')[1], 'base64');
  };
  if (result.packed) {
    // The atlases and what the hero needs to place them, in CSS px (the pictures are drawn at `ratio`).
    const r = request.ratio;
    const { packed } = result;
    writeFileSync(
      path.join(outDir, 'furniture.webp'),
      png({ key: 'furniture', png: packed.furniture }),
    );
    writeFileSync(path.join(outDir, 'cast.webp'), png({ key: 'cast', png: packed.cast }));
    const scaled = (o) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +(v / r).toFixed(2)]));
    const atlas = {
      ratio: r,
      period: +result.period.toFixed(4),
      frame: scaled(packed.frame),
      // Each atlas's size in CSS px: its background-size.
      sizes: {
        furniture: packed.sizes.furniture.map((n) => +(n / r).toFixed(2)),
        cast: packed.sizes.cast.map((n) => +(n / r).toFixed(2)),
      },
      pieces: Object.fromEntries(Object.entries(packed.places).map(([k, v]) => [k, scaled(v)])),
      // How far each still's ink reaches over its feet (its head's top), in CSS px.
      heads: Object.fromEntries(result.stills.map((d) => [d.key, +(d.ay / r).toFixed(2)])),
    };
    writeFileSync(path.join(outDir, 'atlas.json'), `${JSON.stringify(atlas, null, 2)}\n`);
  }
  if (process.env.HERO_CAST_PNGS)
    for (const d of [...result.pieces, ...result.stills])
      writeFileSync(path.join(outDir, `${d.key}.png`), png(d));
  console.log(
    `[hero-cast] ${result.pieces.length} pieces, ${result.stills.length} stills -> ${outDir}`,
  );
} finally {
  await browser.close();
  server.close();
}
