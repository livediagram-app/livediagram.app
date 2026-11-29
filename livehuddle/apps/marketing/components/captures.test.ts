import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CAPTURES, CAPTURE_NAMES, captureSrc, type Capture, type CaptureName } from './captures';

// docs/specs/019-marketing/marketing-site.md "Real captures": every listed capture is in public/captures/ in both
// appearances at its listed size, and every file there is listed, so nothing ships unused.

const DIR = fileURLToPath(new URL('../public/captures/', import.meta.url));

// A WebP's canvas size: the VP8X header's (lossy with alpha or extras), or the VP8 frame's.
function webpSize(file: string) {
  const b = readFileSync(`${DIR}/${file}`);
  expect(b.toString('ascii', 0, 4)).toBe('RIFF');
  expect(b.toString('ascii', 8, 12)).toBe('WEBP');
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  if (chunk === 'VP8 ')
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  throw new Error(`${file}: unexpected ${chunk} chunk`);
}

const files = (name: CaptureName) => {
  const c: Capture = CAPTURES[name];
  return (['light', 'dark'] as const).flatMap((theme) => [
    { file: captureSrc(name, theme).replace('/captures/', ''), width: c.width, height: c.height },
    ...(c.small
      ? [
          {
            file: captureSrc(name, theme, true).replace('/captures/', ''),
            width: c.small,
            height: Math.round((c.small * c.height) / c.width),
          },
        ]
      : []),
  ]);
};

describe('the real captures', () => {
  it.each(CAPTURE_NAMES)('%s is there in both appearances at its listed size', (name) => {
    for (const { file, width, height } of files(name))
      expect({ file, ...webpSize(file) }).toEqual({ file, width, height });
  });

  it('ships no capture that is not listed', () => {
    const listed = new Set(CAPTURE_NAMES.flatMap((n) => files(n).map((f) => f.file)));
    expect(readdirSync(DIR).filter((f) => !listed.has(f))).toEqual([]);
  });

  it('keeps every capture light: no card over 40 KB, no screen over 100 KB', () => {
    for (const name of CAPTURE_NAMES)
      for (const { file, width } of files(name)) {
        const bytes = readFileSync(`${DIR}/${file}`).length;
        expect({ file, over: bytes > (width <= 640 ? 40_000 : 100_000) }).toEqual({
          file,
          over: false,
        });
      }
  });
});
