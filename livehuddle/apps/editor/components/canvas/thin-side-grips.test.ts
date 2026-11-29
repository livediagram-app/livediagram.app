import { describe, expect, it } from 'vitest';
import { acrossThinSide } from '@/components/canvas/element-parts';

// QA 2026-11-29: a Fence's two thickness grips stood on each other over its middle.
describe('acrossThinSide', () => {
  const fence = { width: 200, height: 20 };
  it('drops the grips across a side thinner than 20 px on screen', () => {
    expect(acrossThinSide('n', fence, 0.5)).toBe(true);
    expect(acrossThinSide('s', fence, 0.5)).toBe(true);
    expect(acrossThinSide('e', fence, 0.5)).toBe(false);
  });
  it('keeps them once the side is wide enough to grab', () => {
    expect(acrossThinSide('n', fence, 2)).toBe(false);
  });
});
