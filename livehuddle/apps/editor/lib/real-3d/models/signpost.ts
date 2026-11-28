// Real 3D's Signpost (docs/specs/009-elements/team-pieces.md "Signpost", "In Real 3D"): a wooden post in a tuft of
// grass with a pointed cap and up to three arms, each turned on the post to point at its place and carrying that
// place's name on both faces in the Room Signs' lettering (text-mesh.ts), never mirrored. A board with no place is a
// blank board across the post, as the flat drawing's.

import { shade, type Vec3 } from '../mesh-builder';
import { faceText } from '../text-mesh';
import { SIGNPOST_ARM_H, SIGNPOST_ARM_Z } from '../signpost-arms';
import { KIND_HEIGHT, type Builder, type Model } from './kit';
import { OAK, OAK_DARK, oval, pixels } from './outdoor-kit';

const BOARD = 0xdcac70;
const BOARD_TOP = 0xecc08a;
const INK = 0x451a03;
/** An arm runs from a little behind the post to its tip, its name on the part clear of the post. */
const ARM_BACK = 8;
const ARM_LEN = 50;
const ARM_TIP = 9;
const ARM_T = 3.2;
const NAME_FROM = 5;
const NAME_TO = 50;
/** The name's capitals (before the rise), and how far the ink lies over its face. */
const NAME_CAP = 6;
const INK_OUT = 0.15;

/** One arm at height `z0`, pointing along `a` (radians, in the model's frame) from the post at (`px`, `py`). */
export function signpostArm(
  m: Builder,
  px: number,
  py: number,
  a: number,
  z0: number,
  name: string,
): void {
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const nx = -uy;
  const ny = ux;
  const at = (d: number) => ({ x: px + ux * d, y: py + uy * d });
  const z1 = z0 + SIGNPOST_ARM_H;
  const zm = (z0 + z1) / 2;
  m.slab(at(-ARM_BACK), at(ARM_LEN), ARM_T, z0, z1, BOARD, { top: BOARD_TOP });
  // The pointed tip: a wedge from the board's end to a point at mid height, its two flat sides and two slants.
  const h = ARM_T / 2;
  const e = at(ARM_LEN);
  const t = at(ARM_LEN + ARM_TIP);
  const side = (p: { x: number; y: number }, s: number, z: number): Vec3 => [
    p.x + nx * h * s,
    p.y + ny * h * s,
    z,
  ];
  const face = shade(BOARD, 1);
  for (const s of [1, -1]) {
    const n: Vec3 = [nx * s, ny * s, 0];
    m.tri(side(e, s, z0), side(e, s, z1), side(t, s, zm), n, n, n, face);
  }
  const rise = SIGNPOST_ARM_H / 2;
  const len = Math.hypot(rise, ARM_TIP);
  for (const up of [1, -1]) {
    const n: Vec3 = [(ux * rise) / len, (uy * rise) / len, (up * ARM_TIP) / len];
    const z = up === 1 ? z1 : z0;
    const a0 = side(e, 1, z);
    const a1 = side(e, -1, z);
    const b0 = side(t, 1, zm);
    const b1 = side(t, -1, zm);
    const rgb = shade(up === 1 ? BOARD_TOP : BOARD, 1);
    m.tri(a0, a1, b1, n, n, n, rgb);
    m.tri(a0, b1, b0, n, n, n, rgb);
  }
  // The name on both faces, each reading left to right as seen from its own side.
  const mid = at((NAME_FROM + NAME_TO) / 2);
  for (const s of [1, -1]) {
    const normal: Vec3 = [nx * s, ny * s, 0];
    faceText(m, name, {
      at: [mid.x + normal[0] * (h + INK_OUT), mid.y + normal[1] * (h + INK_OUT), zm],
      right: [normal[1], -normal[0], 0],
      up: [0, 0, 1],
      normal,
      height: NAME_CAP,
      maxWidth: NAME_TO - NAME_FROM,
      colour: INK,
    });
  }
}

export const SIGNPOST_MODEL: Model = (m, { f, arms }) => {
  const { y0, y1 } = f.foot;
  const cy = (y0 + y1) / 2;
  const H = KIND_HEIGHT.signpost!;
  pixels(m, {
    cx: 0,
    cy,
    rx: 18,
    ry: 9,
    cell: 3,
    w0: 0,
    w1: 2,
    paint: oval(0x8ee7ae),
    lit: () => 0xa7f0c2,
  });
  for (const [x, yy] of [
    [-12, 4],
    [10, 5],
    [-4, -7],
    [13, -3],
  ] as const)
    m.c(x, cy + yy, 2, 2, 2, 5, 0x5fbf83, { bare: true });
  m.c(0, cy, 6, 6, 0, H - 6, OAK);
  m.c(0, cy, 8, 8, H - 6, H - 3, OAK_DARK);
  m.c(0, cy, 4, 4, H - 3, H, OAK_DARK);
  SIGNPOST_ARM_Z.forEach((z, i) => {
    const arm = arms?.[i];
    // The arm's canvas angle into the model's frame, which the scene turns by the piece's yaw.
    if (arm) signpostArm(m, 0, cy, arm.angle - f.yaw, z, arm.name);
    else {
      m.b(-40, cy + 3, z, 40, cy + 7, z + SIGNPOST_ARM_H, 0xc89a64, {
        front: 0xe0b07a,
        top: 0xe0b07a,
      });
      m.b(-1, cy + 7, z + 5.5, 1, cy + 7.6, z + 7.5, 0x57534e, { bare: true });
    }
  });
};
