import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The overlay's move (docs/specs/008-canvas/3d-view.md "The overlay"): useFlatBillboards writes where each card stands
// as --space-flat-x/-y, and space-3d.css adds it to the card's own Tailwind anchoring. Tailwind's --tw-translate-x/-y
// start as a bare `0`, and `calc(36px + 0)` is invalid, so adding them raw dropped the whole move from every card
// with no translate class (a Team Garden's pills, a speech bubble): they hung high over the back of a big room.
const css = readFileSync(fileURLToPath(new URL('./space-3d.css', import.meta.url)), 'utf8');

const ruleOf = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf('}', at));
};

describe('the overlay card move', () => {
  const rule = ruleOf('[data-space-view] [data-space-overlay] [data-space-billboard]');
  const translate = /translate:([^;]+);/.exec(rule)?.[1] ?? '';

  it('never adds Tailwind`s raw translate variables, which start as a bare 0', () => {
    expect(translate).not.toBe('');
    expect(translate).not.toContain('--tw-translate');
    expect(translate).toContain('var(--space-flat-x, 0px)');
    expect(translate).toContain('var(--space-flat-y, 0px)');
  });

  it('adds them through properties registered as lengths, so a bare 0 reads as 0px', () => {
    for (const axis of ['x', 'y']) {
      expect(translate).toContain(`var(--space-tw-${axis})`);
      expect(rule).toContain(`--space-tw-${axis}: var(--tw-translate-${axis}, 0px);`);
      const registered = new RegExp(
        `@property --space-tw-${axis} \\{[^}]*syntax: '<length-percentage>';[^}]*initial-value: 0px;`,
      );
      expect(css).toMatch(registered);
    }
  });
});

describe('a piece`s pills in the overlay', () => {
  it('never grow past their size at the view`s middle, their foot on the piece', () => {
    const rule = ruleOf('[data-space-view] [data-space-overlay] [data-gathering-pills]');
    expect(rule).toContain('scale: min(1, calc(1 / var(--space-flat-scale, 1)));');
    expect(rule).toContain('transform-origin: 50% 100%;');
  });
});
