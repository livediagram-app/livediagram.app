import { describe, expect, it } from 'vitest';
import type { HairShape } from './game-look';
import { TriList, ball, type V3 } from './hair-mesh';
import { hairdo, headFrame, type HeadMesh } from './hair-shapes';

const SHAPES: HairShape[] = [
  'buzz',
  'curly',
  'afro',
  'long',
  'bob',
  'bun',
  'topknot',
  'pigtails',
  'braid',
  'spiky',
];

const EYES = { eyeMin: [-0.32, -0.88, 0.02] as V3, eyeMax: [0.33, -0.72, 0.16] as V3 };

/** A head as the men's are: skin all round the skull (a ball about the eyes' height). */
function closedHead(): HeadMesh {
  const t = new TriList();
  ball(t, [0, -0.28, 0.09], [0.6, 0.66, 0.72], 24, 16);
  return { positions: t.positions, index: t.index, ...EYES };
}

/** A head as the women's are: a face and the jaw, the skin stopping under where the hair was. */
function openHead(): HeadMesh {
  const t = new TriList();
  ball(t, [0, -0.02, 0.05], [0.58, 0.6, 0.7], 24, 16, undefined, (p) => p[1] < -0.3 || p[2] < 0);
  return {
    positions: t.positions,
    index: t.index,
    eyeMin: [-0.36, -0.71, -0.03],
    eyeMax: [0.38, -0.54, 0.13],
  };
}

/** A mesh's box, in the head mesh's space. */
function box(p: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, p[i + k]!);
      max[k] = Math.max(max[k]!, p[i + k]!);
    }
  return { min, max };
}

describe('headFrame', () => {
  it('tells a skull the skin covers from one it stops short of', () => {
    expect(headFrame(closedHead()).closed).toBe(true);
    expect(headFrame(openHead()).closed).toBe(false);
  });

  it('measures the skull about the eyes', () => {
    const f = headFrame(closedHead());
    expect(f.c[2]).toBeCloseTo(0.09, 2);
    expect(f.r[0]).toBeGreaterThan(0.5);
    expect(f.r[2]).toBeGreaterThan(0.6);
  });
});

describe('hairdo', () => {
  it('Bald adds no hair; a closed head keeps its skin whole, an open one gets a skull', () => {
    const closed = hairdo(null, closedHead());
    expect(closed).toEqual({ hair: null, skull: null, skinIndex: null });
    const open = hairdo(null, openHead());
    expect(open.hair).toBeNull();
    expect(open.skull!.index.length).toBeGreaterThan(0);
    expect(open.skinIndex!.length).toBeLessThanOrEqual(openHead().index!.length);
  });

  it('builds every style on both kinds of head, low-poly and with every corner in place', () => {
    for (const head of [closedHead(), openHead()])
      for (const shape of SHAPES) {
        const d = hairdo(shape, head);
        const tris = d.hair!.index.length / 3;
        expect(tris, shape).toBeGreaterThan(50);
        // The cost a character carries for its hair: under the packs' own hair (up to about 2,100).
        expect(tris, shape).toBeLessThan(2400);
        for (const v of d.hair!.positions) expect(Number.isFinite(v)).toBe(true);
        for (const i of d.hair!.index) expect(i).toBeLessThan(d.hair!.positions.length / 3);
      }
  });

  it('crops a Buzz close to the scalp, and keeps it off the face', () => {
    const head = closedHead();
    const skin = box(Float32Array.from(head.positions));
    const buzz = box(hairdo('buzz', head).hair!.positions);
    // Barely proud of the skull: no more than a few hundredths of the head's size above or behind it.
    expect(buzz.max[2]! - skin.max[2]!).toBeLessThan(0.05);
    expect(buzz.max[1]! - skin.max[1]!).toBeLessThan(0.05);
    // Above the eyes at the front.
    const f = headFrame(head);
    const p = hairdo('buzz', head).hair!.positions;
    for (let i = 0; i < p.length; i += 3)
      if (p[i + 1]! < f.c[1] - f.r[1] * 0.8) expect(p[i + 2]!).toBeGreaterThan(0.16);
  });

  it('gives each style the shape its name says', () => {
    const head = closedHead();
    const b = Object.fromEntries(SHAPES.map((s) => [s, box(hairdo(s, head).hair!.positions)]));
    const skin = box(Float32Array.from(head.positions));
    const height = (s: HairShape) => b[s]!.max[2]! - skin.max[2]!;
    const below = (s: HairShape) => skin.min[2]! - b[s]!.min[2]!;
    const width = (s: HairShape) => b[s]!.max[0]! - b[s]!.min[0]!;
    // An afro stands well above and out past every close style; curly is fuller than a buzz but smaller than an afro.
    expect(height('afro')).toBeGreaterThan(height('curly'));
    expect(width('afro')).toBeGreaterThan(width('curly'));
    expect(width('curly')).toBeGreaterThan(width('buzz'));
    // A top knot sits on the crown; spiky stands up.
    expect(height('topknot')).toBeGreaterThan(height('bun'));
    expect(height('spiky')).toBeGreaterThan(height('buzz') + 0.1);
    // Long hair falls past the jaw, further than a bob; a braid hangs down the back.
    expect(b.long!.min[2]!).toBeLessThan(b.bob!.min[2]!);
    expect(b.braid!.min[2]!).toBeLessThan(b.buzz!.min[2]! - 0.5);
    expect(b.braid!.max[1]!).toBeGreaterThan(b.buzz!.max[1]! + 0.1);
    // Pigtails hang at both sides.
    expect(width('pigtails')).toBeGreaterThan(width('buzz') + 0.2);
    expect(below('long')).toBeGreaterThan(below('bob'));
  });

  it('builds the same hair for the same head every time', () => {
    const a = hairdo('curly', closedHead()).hair!;
    const b = hairdo('curly', closedHead()).hair!;
    expect(Array.from(a.positions)).toEqual(Array.from(b.positions));
  });
});
