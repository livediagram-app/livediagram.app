// livehuddle's River and Bridge (its docs/specs/009-elements/water-and-transport.md "River", "Bridge").
import { describe, expect, it } from 'vitest';
import { fenceRefuses, fenceSegments } from './collision';
import { isFloorShape } from './office-geometry';
import { riverBank, riverWater, riverWaterBoxes, RIVER_BANK } from './water-crossing';
import type { AvatarSceneElement } from './scene';

const river = { x: 0, y: 100, width: 600, height: 160 };
const shape = (
  id: string,
  kind: string,
  b: { x: number; y: number; width: number; height: number },
) => ({ id, type: 'shape', shape: kind, ...b }) as unknown as AvatarSceneElement;

describe('a river’s water', () => {
  it('lies between its banks along its longer side, either way round', () => {
    expect(riverWater(river)).toEqual({
      x: 0,
      y: 100 + RIVER_BANK,
      width: 600,
      height: 160 - 2 * RIVER_BANK,
    });
    expect(riverWater({ x: 0, y: 0, width: 160, height: 600 })).toEqual({
      x: RIVER_BANK,
      y: 0,
      width: 160 - 2 * RIVER_BANK,
      height: 600,
    });
    // A narrow river's banks are a fifth of its width.
    expect(riverBank(40)).toBe(8);
  });

  it('is cut by a bridge that crosses it from bank to bank, and not by one part way across', () => {
    const across = { x: 250, y: 60, width: 100, height: 240 };
    expect(riverWaterBoxes(river, [across]).map((b) => [b.x, b.width])).toEqual([
      [0, 250],
      [350, 250],
    ]);
    const short = { x: 250, y: 60, width: 100, height: 100 };
    expect(riverWaterBoxes(river, [short])).toHaveLength(1);
    // Two bridges, given in either order, overlapping or at an end.
    const end = { x: -20, y: 60, width: 80, height: 240 };
    expect(riverWaterBoxes(river, [across, end]).map((b) => [b.x, b.width])).toEqual([
      [60, 190],
      [350, 250],
    ]);
    expect(riverWaterBoxes({ x: 0, y: 0, width: 0, height: 100 }, [])).toEqual([]);
  });
});

describe('walking at a river', () => {
  const from = { x: 300, y: 80 };
  const into = { x: 300, y: 180 };
  const refused = (els: AvatarSceneElement[]) =>
    fenceSegments(els).some((f) => fenceRefuses(from, into, f));

  it('refuses a step onto the water', () => {
    expect(refused([shape('r', 'river', river)])).toBe(true);
    expect(fenceSegments([shape('r', 'river', river)]).every((f) => f.water)).toBe(true);
  });

  it('lets a character across on a bridge from bank to bank, and refuses stepping off it into the water', () => {
    const els = [
      shape('r', 'river', river),
      shape('b', 'bridge', { x: 250, y: 60, width: 100, height: 240 }),
    ];
    expect(refused(els)).toBe(false);
    const onBridge = { x: 300, y: 180 };
    const off = { x: 200, y: 180 };
    expect(fenceSegments(els).some((f) => fenceRefuses(onBridge, off, f))).toBe(true);
  });

  it('walks its banks, a bridge and a train line as floor', () => {
    for (const kind of ['river', 'bridge', 'train-line']) expect(isFloorShape(kind)).toBe(true);
  });
});
