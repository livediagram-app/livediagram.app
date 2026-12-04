import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import type { Element, Tab } from '@livediagram/document';
import { applied } from './fixtures/outcomes';
import { applyEditOperations } from './apply';

// A size write is fitted to the label at finalise (resize-fit-labels.test.ts), which moves what stands past a grown box.
// A changeset resizing 500 boxes of a 2,000-box tab narrower than their labels measured 98 ms CPU (median of 5; the
// room-making pass scanning every pair took 535 ms). A budget well above that.
const tab = (): Tab =>
  ({
    id: 't',
    name: 'T',
    elements: Array.from({ length: 2_000 }, (_, i) => ({
      id: `b${i}`,
      type: 'shape',
      shape: 'square',
      x: (i % 50) * 300,
      y: Math.floor(i / 50) * 160,
      width: 240,
      height: 95,
      label: `Curated Recommendations ${i}`,
    })),
  }) as unknown as Tab;
const ops = Array.from({ length: 500 }, (_, i) => ({
  op: 'set',
  target: `id:"b${i * 4}"`,
  fields: { width: 150, height: 67 },
}));

describe('fitting 500 resized boxes on a 2,000-box tab', () => {
  it('finishes within its budget, every resized box grown back', () => {
    applyEditOperations(tab(), ops as never);
    const times: number[] = [];
    let out: Element[] = [];
    for (let run = 0; run < 3; run++) {
      const given = tab();
      times.push(
        cpuMsOf(() => (out = applied(applyEditOperations(given, ops as never)).tab.elements)),
      );
    }
    expect(Math.min(...times)).toBeLessThan(cpuBudgetMs(400));
    expect(out.filter((e) => (e as { width?: number }).width === 150)).toEqual([]);
  });
});
