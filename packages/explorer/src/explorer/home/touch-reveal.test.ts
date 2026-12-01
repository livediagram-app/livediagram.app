// A control that waits for a hover must show on a device with no hover (one-explorer.md "Home": the ⋯ menus and pin
// buttons on Home's tiles, cards and rows). Every class that hides one is gated on a hover-capable fine pointer, so
// touch screens always show it, and focus still shows it for keyboards.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const GATE = '[@media(hover:hover)_and_(pointer:fine)]:';
const here = __dirname;
const files = [
  ...readdirSync(here)
    .filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))
    .map((f) => join(here, f)),
  join(here, '../../ui/RowMenu.tsx'),
];

describe('hover-only controls on Home', () => {
  it('hide only where there is a hover to reveal them, and show on focus', () => {
    const hidden: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/[^\s'"`{]*opacity-0\b/g)) {
        const cls = m[0];
        if (cls.startsWith('group-') || cls.includes('data-') || cls.includes('aria-')) continue;
        if (!cls.startsWith(GATE)) hidden.push(`${file.split('/').pop()}: ${cls}`);
      }
      // Where it hides, a hover and a keyboard bring it back.
      if (text.includes(`${GATE}opacity-0`)) {
        expect(text, file).toMatch(/group-hover:opacity-100/);
        expect(text, file).toMatch(/focus-(?:visible|within):opacity-100/);
      }
    }
    expect(hidden).toEqual([]);
  });
});
