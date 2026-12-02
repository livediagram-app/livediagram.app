import { describe, expect, it } from 'vitest';
import { tiersSideBySide } from './graph-tiers-pack';
import type { BoxedElement, Element } from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers": narrow tiers stand side by side.
const box = (id: string, x: number, y: number, width: number, height: number, frame = false) =>
  ({
    id,
    type: 'shape',
    shape: frame ? 'frame' : 'square',
    x,
    y,
    width,
    height,
    label: id,
  }) as unknown as Element;
const at = (els: readonly Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;

// Three tiers down the page: two narrow frames over a wide one.
const tiers = (lowerWidth = 400) => [
  box('top', 0, 0, 400, 200, true),
  box('a', 20, 40, 100, 60),
  box('mid', 0, 300, lowerWidth, 200, true),
  box('b', 20, 340, 100, 60),
  box('wide', 0, 600, 1200, 200, true),
  box('c', 20, 640, 100, 60),
];

describe('tiersSideBySide', () => {
  it('sets the lower of two narrow frames beside the upper and moves the tiers below up', () => {
    const packed = tiersSideBySide(tiers())!;
    expect(at(packed, 'mid')).toMatchObject({ x: 460, y: 0 });
    expect(at(packed, 'b')).toMatchObject({ x: 480, y: 40 });
    expect(at(packed, 'wide').y).toBe(300);
    expect(at(packed, 'c').y).toBe(340);
  });

  it('moves the upper frame left only as far as the pair needs to stay within the width', () => {
    const els = tiers();
    els[0] = box('top', 600, 0, 400, 200, true);
    els[1] = box('a', 620, 40, 100, 60);
    const packed = tiersSideBySide(els)!;
    expect(at(packed, 'top').x).toBe(340);
    expect(at(packed, 'mid').x).toBe(800);
  });

  it('leaves a pair too wide for the drawing, a tier that is not one frame, or nothing to gain', () => {
    expect(tiersSideBySide(tiers(800))).toBeNull();
    expect(tiersSideBySide([...tiers(), box('loose', 900, 320, 100, 60)])).toBeNull();
    // Wide and short: its height never limits the fit, so standing two tiers together gains nothing.
    expect(
      tiersSideBySide([
        box('p', 0, 0, 200, 60, true),
        box('q', 0, 100, 200, 60, true),
        box('w', 0, 200, 4000, 60, true),
      ]),
    ).toBeNull();
    expect(tiersSideBySide([])).toBeNull();
  });
});
