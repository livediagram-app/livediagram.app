import { describe, expect, it } from 'vitest';
import { nextFold, STRIP_FOLD_MAX } from './useStripFold';

// docs/specs/032-model/model-pages.md "The 3D tools": the strip folds a level at a time while it overflows, and
// unfolds only once the wider level it left fits again.
describe('nextFold', () => {
  it('folds one more level while the strip is wider than its room', () => {
    expect(nextFold(0, 700, [], 500)).toBe(1);
    expect(nextFold(1, 560, [700], 500)).toBe(2);
    expect(nextFold(STRIP_FOLD_MAX, 520, [700, 560, 540, 530], 500)).toBe(STRIP_FOLD_MAX);
  });

  it('stays while it fits but the wider level would not', () => {
    expect(nextFold(1, 480, [700], 500)).toBe(1);
    expect(nextFold(0, 480, [], 500)).toBe(0);
  });

  it('unfolds once the wider level fits again', () => {
    expect(nextFold(2, 420, [700, 560], 600)).toBe(1);
    expect(nextFold(1, 560, [700], 720)).toBe(0);
  });
});
