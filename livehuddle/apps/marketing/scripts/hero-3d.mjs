#!/usr/bin/env node
// Draws the landing hero's furniture and characters with Real 3D (docs/specs/019-marketing/marketing-site.md "Hero"):
// asks for every piece and still the cast needs (./hero-3d-request.ts), has the editor's own engine draw them
// (livehuddle/apps/editor/scripts/hero-cast/capture.mjs), and writes the two atlases to public/hero/ and where
// everything is to components/hero-3d.generated.json. Run after changing the cast or a piece's model:
//
//   node scripts/hero-3d.mjs
//
// then `HERO_SPACE_WRITE=1 corepack pnpm exec vitest run lib/hero-space-floor.test.tsx` writes the keyframes afresh.

import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '..');
const work = mkdtempSync(path.join(tmpdir(), 'hero-3d-'));
const generated = path.join(app, 'components/hero-3d.generated.json');

// The motion module reads the atlas it is about to write (for the keyframes, not for what is drawn): a first run starts
// from a stub.
try {
  readFileSync(generated, 'utf8');
} catch {
  writeFileSync(
    generated,
    JSON.stringify({
      period: 1,
      frame: { width: 1, height: 1, ax: 0, ay: 0 },
      head: 0,
      seatedHead: 0,
      rows: [],
    }),
  );
}

await build({
  entryPoints: [path.join(here, 'hero-3d-request.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: path.join(work, 'request.mjs'),
  tsconfig: path.join(app, 'tsconfig.json'),
  loader: { '.css': 'empty', '.svg': 'empty' },
  logLevel: 'warning',
});
const ask = JSON.parse(
  execFileSync(process.execPath, [path.join(work, 'request.mjs')], { encoding: 'utf8' }),
);
writeFileSync(path.join(work, 'request.json'), JSON.stringify(ask.request));

const out = path.join(work, 'out');
execFileSync(
  process.execPath,
  [
    path.resolve(app, '../editor/scripts/hero-cast/capture.mjs'),
    path.join(work, 'request.json'),
    out,
  ],
  { stdio: 'inherit', cwd: path.resolve(app, '../editor') },
);
const atlas = JSON.parse(readFileSync(path.join(out, 'atlas.json'), 'utf8'));
copyFileSync(path.join(out, 'furniture.webp'), path.join(app, 'public/hero/3d-furniture.webp'));
copyFileSync(path.join(out, 'cast.webp'), path.join(app, 'public/hero/3d-cast.webp'));

const { heads } = atlas;
const of = (match) =>
  Math.max(
    ...Object.entries(heads)
      .filter(([k]) => match(k))
      .map(([, v]) => v),
  );
const result = {
  period: atlas.period,
  frame: atlas.frame,
  sizes: atlas.sizes,
  // How far the head's top stands over the feet, standing and seated, in stage px.
  head: of((k) => /-stand-/.test(k)),
  seatedHead: Number.isFinite(of((k) => k.endsWith('-sit')))
    ? of((k) => k.endsWith('-sit'))
    : of((k) => /-stand-/.test(k)),
  rows: ask.names,
  pieces: atlas.pieces,
  flat: ask.flat,
  stages: ask.layout,
};
writeFileSync(generated, `${JSON.stringify(result, null, 2)}\n`);
// In the repo's own format, so the format check passes on what it writes.
execFileSync(path.resolve(app, '../../../node_modules/.bin/prettier'), ['--write', generated], {
  stdio: 'ignore',
});
console.log(
  `[hero-3d] wrote public/hero/3d-furniture.webp, public/hero/3d-cast.webp and ${path.relative(app, generated)}`,
);
