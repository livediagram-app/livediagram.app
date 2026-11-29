// Real 3D's creatures (docs/specs/008-canvas/wildlife.md, 009-elements/fish-tank.md): a songbird, a pigeon, a
// butterfly, a duck, a tank's fish, its bubbles and its water plants, each tiny and low-poly in the scene's own
// smooth lit look, built once in scene px (not risen) and drawn instanced. Each comes with two numbers per corner
// beside its colours: `bend` (how a corner moves with the creature's one moving number: a wing's side, +1 right and
// -1 left, rotating up about the body; how far along a fish's tail or up a plant's blade it is) and `tint` (1 where
// the creature's own colour shows). Every creature faces +y (its nose) with x to its right and z up; a bird's,
// a pigeon's and a butterfly's origin is its shoulders (the wings' hinge), a duck's its waterline. Pure: no three.js.
import { faceNormal, type Rgb, type Vec3 } from '../mesh-builder';
import { Builder } from './kit';

export type CreatureMesh = {
  positions: Float32Array;
  colours: Float32Array;
  normals: Float32Array;
  bend: Float32Array;
  tint: Float32Array;
  /** How far below its origin its feet are (a bird's, a pigeon's): where it stands from. */
  feet: number;
};

/** Builds a creature part by part, each part with its own bend and tint. */
class Parts {
  readonly m = new Builder();
  private readonly bends: number[] = [];
  private readonly tints: number[] = [];

  /** Adds what `draw` builds, every corner bent by `bend` (a number, or one worked out from the corner) and tinted. */
  part(draw: (m: Builder) => void, bend: number | ((p: Vec3) => number) = 0, tint = 0): void {
    const from = this.m.positions.length / 3;
    draw(this.m);
    const to = this.m.positions.length / 3;
    for (let i = from; i < to; i++) {
      const p = this.m.positions;
      const at: Vec3 = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
      this.bends.push(typeof bend === 'number' ? bend : bend(at));
      this.tints.push(tint);
    }
  }

  /** A flat two-sided panel through `pts` (a wing, a fin, a tail): a fan of triangles from its first point. */
  panel(pts: readonly Vec3[], colour: Rgb, bend: number, tint = 0): void {
    this.part(
      (m) => {
        for (let i = 1; i + 1 < pts.length; i++) {
          const n = faceNormal(pts[0]!, pts[i]!, pts[i + 1]!);
          m.tri(pts[0]!, pts[i]!, pts[i + 1]!, n, n, n, rgb(colour));
        }
      },
      bend,
      tint,
    );
  }

  done(feet = 0): CreatureMesh {
    return {
      positions: new Float32Array(this.m.positions),
      colours: new Float32Array(this.m.colours),
      normals: new Float32Array(this.m.normals),
      bend: new Float32Array(this.bends),
      tint: new Float32Array(this.tints),
      feet,
    };
  }
}

const rgb = (c: Rgb): [number, number, number] => [
  ((c >> 16) & 255) / 255,
  ((c >> 8) & 255) / 255,
  (c & 255) / 255,
];

/** Low-poly rounds: few segments, so a creature is a handful of facets. */
const EGG = { segments: 8, rings: 5 };

/** A wing from the shoulder at x = `root` out to `span`, swept back, on the side `side` (+1 right, -1 left). */
function wing(
  p: Parts,
  side: 1 | -1,
  root: number,
  span: number,
  chord: number,
  colour: Rgb,
  tip: Rgb,
): void {
  const s = side;
  p.panel(
    [
      [s * root, chord * 0.45, 0.3],
      [s * span * 0.55, chord * 0.35, 0.5],
      [s * span * 0.55, -chord * 0.55, 0.3],
      [s * root, -chord * 0.6, 0.2],
    ],
    colour,
    s,
  );
  p.panel(
    [
      [s * span * 0.55, chord * 0.35, 0.5],
      [s * span, -chord * 0.1, 0.6],
      [s * span * 0.9, -chord * 0.6, 0.4],
      [s * span * 0.55, -chord * 0.55, 0.3],
    ],
    tip,
    s,
  );
}

/** A small brown songbird (a sparrow), about 10 px long, wings spread 15. */
export function songbird(): CreatureMesh {
  const p = new Parts();
  const BROWN = 0x8b5e3c;
  const LIGHT = 0xb08058;
  const CREAM = 0xeadcc4;
  const DARK = 0x2b2420;
  p.part((m) => m.sphere(0, -0.6, 0, 2.5, 4.2, 2.4, BROWN, EGG));
  p.part((m) => m.sphere(0, 0.9, -0.7, 1.9, 2.4, 1.8, CREAM, EGG));
  p.part((m) => m.sphere(0, 3.4, 1.5, 1.9, 1.9, 1.8, LIGHT, EGG));
  p.part((m) => m.tube([0, 5, 1.4], [0, 6.8, 1.2], 0.55, 0xd9a441, { segments: 5, r1: 0.1 }));
  p.part((m) => {
    m.sphere(1.3, 4.1, 2.1, 0.4, 0.4, 0.4, DARK, { segments: 5, rings: 3 });
    m.sphere(-1.3, 4.1, 2.1, 0.4, 0.4, 0.4, DARK, { segments: 5, rings: 3 });
  });
  p.panel(
    [
      [-1.1, -3.8, 0.4],
      [1.1, -3.8, 0.4],
      [1.6, -7.6, 1.4],
      [-1.6, -7.6, 1.4],
    ],
    BROWN,
    0,
  );
  p.part((m) => {
    m.b(-0.9, -0.3, -3.8, -0.5, 0.1, -2, DARK, { bare: true, sharp: true });
    m.b(0.5, -0.3, -3.8, 0.9, 0.1, -2, DARK, { bare: true, sharp: true });
  });
  wing(p, 1, 1.6, 7.6, 5.4, BROWN, LIGHT);
  wing(p, -1, 1.6, 7.6, 5.4, BROWN, LIGHT);
  return p.done(3.8);
}

/** A grey town pigeon with a green and violet sheen on its neck, about 13 px long, wings spread 20. */
export function pigeon(): CreatureMesh {
  const p = new Parts();
  const GREY = 0x8e96a3;
  const PALE = 0xb7bdc7;
  const DARK = 0x4b5160;
  const NECK = 0x5e8a7a;
  const VIOLET = 0x7a6a9a;
  p.part((m) => m.sphere(0, -0.8, 0, 3.2, 5.2, 3, GREY, EGG));
  p.part((m) => m.sphere(0, 2.8, 1.1, 2.6, 2.6, 2.5, NECK, EGG));
  p.part((m) => m.sphere(0, 2.2, 0.2, 2.5, 2.2, 2.3, VIOLET, EGG));
  p.part((m) => m.sphere(0, 4.6, 2.8, 1.9, 2.1, 1.9, PALE, EGG));
  p.part((m) => m.tube([0, 6.3, 2.6], [0, 7.8, 2.3], 0.5, 0x3a3a3a, { segments: 5, r1: 0.15 }));
  p.part((m) => {
    m.sphere(1.35, 5.2, 3.3, 0.45, 0.45, 0.45, 0xe67e22, { segments: 5, rings: 3 });
    m.sphere(-1.35, 5.2, 3.3, 0.45, 0.45, 0.45, 0xe67e22, { segments: 5, rings: 3 });
  });
  p.panel(
    [
      [-1.6, -4.8, 0.3],
      [1.6, -4.8, 0.3],
      [2, -9.2, 0.9],
      [-2, -9.2, 0.9],
    ],
    DARK,
    0,
  );
  p.part((m) => {
    m.b(-1.1, -0.4, -4.6, -0.6, 0.2, -2.4, 0xd27a86, { bare: true, sharp: true });
    m.b(0.6, -0.4, -4.6, 1.1, 0.2, -2.4, 0xd27a86, { bare: true, sharp: true });
  });
  wing(p, 1, 2, 10, 6.4, PALE, DARK);
  wing(p, -1, 2, 10, 6.4, PALE, DARK);
  return p.done(4.6);
}

/** A butterfly, about 9 px across its wings, white where its own colour tints it; a thin dark body. */
export function butterfly(): CreatureMesh {
  const p = new Parts();
  const BODY = 0x3a2f2a;
  const WING = 0xffffff;
  const EDGE = 0x5b4a3f;
  p.part((m) => m.tube([0, -2.2, 0], [0, 2, 0.2], 0.45, BODY, { segments: 5 }));
  p.part((m) => m.sphere(0, 2.4, 0.3, 0.6, 0.6, 0.6, BODY, { segments: 5, rings: 3 }));
  for (const s of [1, -1] as const) {
    // A forewing, a hindwing, and a dark tip on each forewing.
    p.panel(
      [
        [s * 0.4, 0.4, 0],
        [s * 4.2, 2.8, 0.1],
        [s * 4.6, 0.6, 0.1],
        [s * 0.5, -0.4, 0],
      ],
      WING,
      s,
      1,
    );
    p.panel(
      [
        [s * 0.5, -0.3, 0],
        [s * 3.6, -0.6, 0.1],
        [s * 3, -3.2, 0.1],
        [s * 0.4, -1.8, 0],
      ],
      WING,
      s,
      1,
    );
    p.panel(
      [
        [s * 3.4, 2.4, 0.12],
        [s * 4.2, 2.8, 0.12],
        [s * 4.6, 0.6, 0.12],
        [s * 4.1, 1.1, 0.12],
      ],
      EDGE,
      s,
    );
  }
  return p.done(0);
}

/** A duck at its waterline (z 0), about 22 px long; its head (green on a drake, brown on a duck) takes its colour. */
export function duck(): CreatureMesh {
  const p = new Parts();
  const BODY = 0x9a8f80;
  const BACK = 0x6f6458;
  const BREAST = 0x7a4a33;
  const WHITE = 0xf4f1ea;
  const BILL = 0xe8b130;
  p.part((m) => m.sphere(0, -0.5, 0.6, 4.6, 7.4, 3.4, BODY, { segments: 10, rings: 6 }));
  p.part((m) => m.sphere(0, -1.6, 2.6, 3.6, 5.2, 1.6, BACK, EGG));
  p.part((m) => m.sphere(0, 4.4, 1.6, 3.4, 2.8, 2.8, BREAST, EGG));
  p.part((m) => m.tube([0, 5.2, 3.6], [0, 6.2, 6.4], 1.5, WHITE, { segments: 8 }));
  p.part((m) => m.sphere(0, 6.6, 7.6, 2.3, 2.7, 2.3, 0xffffff, EGG), 0, 1);
  p.part((m) => m.tube([0, 8.6, 7.3], [0, 11, 6.9], 0.9, BILL, { segments: 6, r1: 0.6 }));
  p.part((m) => {
    m.sphere(1.6, 7.4, 8.4, 0.45, 0.45, 0.45, 0x1c1c1c, { segments: 5, rings: 3 });
    m.sphere(-1.6, 7.4, 8.4, 0.45, 0.45, 0.45, 0x1c1c1c, { segments: 5, rings: 3 });
  });
  // A tail turned up at the back.
  p.part((m) => m.tube([0, -6.6, 1.6], [0, -8.6, 3.6], 1.3, BACK, { segments: 6, r1: 0.3 }));
  return p.done(0);
}

/** A small tank fish, about 9 px long, its body its own colour, a white stripe, its tail beating (bend 0 to 1). */
export function fish(): CreatureMesh {
  const p = new Parts();
  const tail = (q: Vec3) => Math.max(0, Math.min(1, -q[1] / 7));
  p.part((m) => m.sphere(0, 0, 0, 1.4, 4, 2.3, 0xffffff, EGG), tail, 1);
  p.part((m) => m.sphere(0, 1.2, 0, 1.45, 0.6, 2.2, 0xf8fafc, { segments: 6, rings: 4 }), tail);
  p.part((m) => {
    m.sphere(1.05, 2.6, 0.6, 0.38, 0.38, 0.38, 0x111111, { segments: 5, rings: 3 });
    m.sphere(-1.05, 2.6, 0.6, 0.38, 0.38, 0.38, 0x111111, { segments: 5, rings: 3 });
  });
  p.panel(
    [
      [0, -3.4, 0],
      [0, -6.4, 2.2],
      [0, -5.6, 0],
      [0, -6.4, -2.2],
    ],
    0xffffff,
    0,
    1,
  );
  // A fin along its back.
  p.panel(
    [
      [0, -0.8, 2],
      [0, 1.4, 2.6],
      [0, -1.8, 3.2],
    ],
    0xffffff,
    0,
    1,
  );
  const mesh = p.done(0);
  // Every corner behind the middle swings with the tail, the further back the more.
  for (let i = 0; i < mesh.bend.length; i++)
    mesh.bend[i] = tail([0, mesh.positions[i * 3 + 1]!, 0]);
  return mesh;
}

/** A bubble: a little pale ball. */
export function bubble(): CreatureMesh {
  const p = new Parts();
  p.part((m) => m.sphere(0, 0, 0, 0.9, 0.9, 0.9, 0xe6f7ff, { segments: 6, rings: 4 }));
  return p.done(0);
}

/** A tank's water plant: a clump of three ribbon leaves `h` tall, each corner swaying by how high up it is. */
export function waterPlant(h = 22): CreatureMesh {
  const p = new Parts();
  const GREEN = [0x2f9e5b, 0x46b86f, 0x2a8a52] as const;
  const leaves = [
    { x: -1.6, lean: -2.5 },
    { x: 0.4, lean: 1 },
    { x: 1.8, lean: 3 },
  ];
  leaves.forEach((l, i) => {
    const top = h * (0.7 + 0.15 * i);
    const pts: Vec3[] = [];
    const steps = 4;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const w = 1.1 * (1 - t * 0.7);
      pts.push([l.x + l.lean * t * t - w, 0, top * t], [l.x + l.lean * t * t + w, 0, top * t]);
    }
    p.part(
      (m) => {
        for (let k = 0; k < steps; k++) {
          const a = pts[k * 2]!;
          const b = pts[k * 2 + 1]!;
          const c = pts[k * 2 + 3]!;
          const d = pts[k * 2 + 2]!;
          m.quad(a, b, c, d, rgb(GREEN[i]!));
        }
      },
      (q) => Math.max(0, q[2] / h),
    );
  });
  return p.done(0);
}
