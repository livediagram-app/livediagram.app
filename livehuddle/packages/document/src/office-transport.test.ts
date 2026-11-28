// Water and transport (docs/specs/009-elements/water-and-transport.md): the drawings, the Train Platform's type, the
// Food Truck's hours and its drink.
import { describe, expect, it } from 'vitest';
import {
  bridgeParts,
  createShape,
  OFFICE_ART,
  paintOrder,
  pieceVariant,
  riverParts,
  TRAIN_TRACK,
  trainLineParts,
  trainTrack,
  turnPiece,
  type Element,
} from './index';

describe('the drawings', () => {
  it('draw nothing without a size', () => {
    expect(riverParts(0, 100)).toEqual([]);
    expect(bridgeParts(100, 0)).toEqual([]);
    expect(trainLineParts(0, 0)).toEqual([]);
  });

  it('lay a river’s banks and a line’s sleepers along the longer side, either way round', () => {
    const across = riverParts(480, 160);
    const down = riverParts(160, 480);
    expect(across.length).toBe(down.length);
    expect(across[0]).toMatchObject({ tag: 'rect', role: 'floor', w: 480, h: 160 });
    const sleepers = (w: number, h: number, platform = false) =>
      trainLineParts(w, h, platform).filter((p) => p.tag === 'rect' && p.role === 'mark').length;
    expect(sleepers(640, 96)).toBe(sleepers(96, 640));
    expect(bridgeParts(96, 240).length).toBeGreaterThan(4);
  });

  it('puts a Train Platform’s track past its platform, and a plain line’s across its box', () => {
    expect(trainTrack(96, false)).toEqual({ a0: 0, a1: 96 });
    expect(trainTrack(160, true)).toEqual({ a0: 160 - TRAIN_TRACK, a1: 160 });
    expect(trainLineParts(640, 160, true).length).toBe(trainLineParts(640, 160).length + 2);
    const platform = createShape('train-line', 0, 0);
    expect(pieceVariant(platform)).toBe('plain');
    expect(pieceVariant({ ...platform, variant: 'platform' })).toBe('platform');
  });

  it('draws the Bus Stop and Food Truck from fixed drawings', () => {
    expect(OFFICE_ART['bus-stop'].front.parts.length).toBeGreaterThan(0);
    expect(OFFICE_ART['food-truck'].front.parts.length).toBeGreaterThan(0);
    expect(createShape('bus-stop', 0, 0)).toMatchObject({
      width: 160,
      height: 96,
      aspectLocked: true,
    });
    expect(createShape('food-truck', 0, 0)).toMatchObject({ width: 192, height: 112, label: '' });
    expect(createShape('river', 0, 0)).toMatchObject({ width: 480, height: 160, label: '' });
  });
});

describe('laying them out', () => {
  it('turns a river, a bridge and a line as a road turns: its sides swap about its middle', () => {
    for (const kind of ['river', 'bridge', 'train-line'] as const) {
      const el = { ...createShape(kind, 0, 0), id: kind };
      const turned = turnPiece(el, 'e');
      expect([turned.width, turned.height]).toEqual([el.height, el.width]);
      expect(turned.x + turned.width / 2).toBeCloseTo(el.x + el.width / 2);
    }
  });

  it('paints a bridge over the river and road under it, whatever was placed first', () => {
    const bridge = { ...createShape('bridge', 0, 0), id: 'b' } as Element;
    const river = { ...createShape('river', 0, 0), id: 'r' } as Element;
    expect(paintOrder([bridge, river]).map((e) => e.id)).toEqual(['r', 'b']);
  });
});
