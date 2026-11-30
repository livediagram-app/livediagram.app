// Real 3D's Cubicle Divider (docs/specs/009-elements/cubicle-divider.md "How it looks"): a thin fabric panel about
// 1.4 m tall, lifted a little off the floor on two legs, each on a foot that runs across the panel, its top and both
// ends capped in an aluminium rail. It stands along its box's longer side, whichever way it runs (a quarter turn swaps
// its box's sides, as a Fence's). The fabric is the piece's wash (its fill, or the felt). Pure: no three.js, no DOM.

import type { BoxSpec, Rgb } from '../mesh-builder';
import { KIND_HEIGHT, mix, type Builder, type ModelContext, type ModelTable } from './kit';

const ALUMINIUM = 0xd3d9e0;
const ALUMINIUM_DEEP = 0x8c97a5;

/** The panel's fabric thickness, the rail's (a little proud of both faces) and the gap under the panel. */
const PANEL = 3;
const RAIL = 4.2;
const LIFT = 5;

/** The divider's model in its frame: along x when its box is wider than deep, else along y. */
export function cubicleDivider(m: Builder, c: ModelContext): void {
  const { W, D } = c.f;
  const along = W >= D;
  const L = along ? W : D;
  const across = along ? D : W;
  const H = KIND_HEIGHT['cubicle-divider']!;
  // A box from u0 to u1 along the run, v0 to v1 across it, z0 to z1 up, in the frame.
  const box = (
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    z0: number,
    z1: number,
    colour: Rgb,
    o: Partial<BoxSpec> = {},
  ) => (along ? m.b(u0, v0, z0, u1, v1, z1, colour, o) : m.b(v0, u0, z0, v1, u1, z1, colour, o));
  const half = L / 2;
  const cap = Math.min(2, L * 0.03);
  const fabric = c.t.seat;
  // The feet, across the panel near each end, and the legs up from them to the panel's foot.
  const inset = Math.min(Math.max(8, L * 0.12), L / 3);
  const foot = Math.max(PANEL + 2, Math.min(across, 22)) / 2;
  for (const u of [-half + inset, half - inset]) {
    box(u - 1.5, u + 1.5, -foot, foot, 0, 1.6, ALUMINIUM, { top: mix(ALUMINIUM, 0xffffff, 0.2) });
    box(u - 1, u + 1, -1, 1, 1.6, LIFT + 1, ALUMINIUM_DEEP, { bare: true });
  }
  // The fabric panel, a deeper base rail along its foot, and a lighter seam along its middle on both faces.
  box(-half + cap, half - cap, -PANEL / 2, PANEL / 2, LIFT, H - 1.5, fabric);
  box(
    -half + cap,
    half - cap,
    -PANEL / 2 - 0.2,
    PANEL / 2 + 0.2,
    LIFT,
    LIFT + 1.5,
    ALUMINIUM_DEEP,
    {
      bare: true,
    },
  );
  const seam = mix(fabric, 0xffffff, 0.12);
  const mid = (LIFT + H) / 2;
  box(
    -half + cap + 1,
    half - cap - 1,
    -PANEL / 2 - 0.15,
    PANEL / 2 + 0.15,
    mid - 0.3,
    mid + 0.3,
    seam,
    {
      bare: true,
    },
  );
  // The aluminium rail along its top and down both ends.
  box(-half, half, -RAIL / 2, RAIL / 2, H - 1.5, H, ALUMINIUM, {
    top: mix(ALUMINIUM, 0xffffff, 0.25),
  });
  box(-half, -half + cap, -RAIL / 2, RAIL / 2, LIFT, H - 1.5, ALUMINIUM);
  box(half - cap, half, -RAIL / 2, RAIL / 2, LIFT, H - 1.5, ALUMINIUM);
}

export const CUBICLE_MODELS: ModelTable = {
  'cubicle-divider': cubicleDivider,
};
