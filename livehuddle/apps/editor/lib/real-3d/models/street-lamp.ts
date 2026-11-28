// Real 3D's Street Lamp (docs/specs/009-elements/office-amenities.md "Lamps"): a dark cast-iron post on a round
// plinth, a scrolled bracket under a four-sided lantern with a pointed cap and a finial, its glass a warm cream lit a
// little from within (brighter after dark, sky-light.ts's glow; the lamp adds no light to the scene). Pure.
import { shade as tone, type Vec3 } from '../mesh-builder';
import type { ModelTable } from './kit';

/** The iron, its own (it takes no theme), and the lantern's glass. */
export const STREET_LAMP_IRON = 0x2f3b36;
const IRON_DEEP = 0x1f2724;
const GLASS = 0xfff1c8;
/** How much brighter than lit the lantern's glass is: it reads lit from within on every side. */
const GLOW = 1.35;

/** Where the lantern's middle is, as built, before the scene's rise. */
export const STREET_LAMP_LANTERN_Z = 105;
const LANTERN_Z0 = 95;
const LANTERN_Z1 = 115;

/** A four-sided frustum of glowing glass about (x, y): half-widths `r0` at `z0` and `r1` at `z1`. */
function lanternGlass(
  m: Parameters<ModelTable[string]>[0],
  x: number,
  y: number,
  z0: number,
  z1: number,
  r0: number,
  r1: number,
): void {
  const rgb = tone(GLASS, 1).map((c) => c * GLOW) as [number, number, number];
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = corners[i]!;
    const [bx, by] = corners[(i + 1) % 4]!;
    const a0: Vec3 = [x + ax * r0, y + ay * r0, z0];
    const b0: Vec3 = [x + bx * r0, y + by * r0, z0];
    const a1: Vec3 = [x + ax * r1, y + ay * r1, z1];
    const b1: Vec3 = [x + bx * r1, y + by * r1, z1];
    // Its normal straight out of the side, tipped a little up as the lantern widens toward its top.
    const nx = (ax + bx) / 2;
    const ny = (ay + by) / 2;
    const tip = (r0 - r1) / (z1 - z0);
    const l = Math.hypot(nx, ny, tip) || 1;
    const n: Vec3 = [nx / l, ny / l, tip / l];
    m.tri(a0, b0, b1, n, n, n, rgb);
    m.tri(a0, b1, a1, n, n, n, rgb);
  }
}

export const STREET_LAMP_MODELS: ModelTable = {
  'street-lamp': (m, { f }) => {
    const { y0, y1 } = f.foot;
    const y = (y0 + y1) / 2;
    // The plinth: a round foot, a step and a fluted collar the post rises from.
    m.cylinder(0, y, 0, 3, 8, 7.6, IRON_DEEP, { segments: 20 });
    m.cylinder(0, y, 3, 7, 6, 5.2, STREET_LAMP_IRON, { segments: 20 });
    m.cylinder(0, y, 7, 16, 3.6, 2.8, STREET_LAMP_IRON, { segments: 16 });
    // The post, slimming as it rises, ringed twice.
    m.cylinder(0, y, 16, 90, 2.2, 1.6, STREET_LAMP_IRON, { segments: 14 });
    m.cylinder(0, y, 40, 42, 2.8, 2.8, IRON_DEEP, { segments: 14 });
    m.cylinder(0, y, 88, 92, 2.6, 3.2, IRON_DEEP, { segments: 14 });
    // The bracket's scrolls, out each side under the lantern.
    for (const s of [-1, 1]) {
      m.tube([0, y, 86], [s * 5, y, 90], 0.6, STREET_LAMP_IRON, { segments: 6 });
      m.tube([s * 5, y, 90], [s * 5.5, y, 94], 0.6, STREET_LAMP_IRON, { segments: 6 });
    }
    // The lantern: a tray, the glass widening up to a rim, iron at its four corners, the bulb in it.
    m.cylinder(0, y, 91, LANTERN_Z0, 3.4, 9, IRON_DEEP, { segments: 16 });
    lanternGlass(m, 0, y, LANTERN_Z0, LANTERN_Z1, 6.2, 8.8);
    for (const [cx, cy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      m.tube(
        [cx * 6.4, y + cy * 6.4, LANTERN_Z0],
        [cx * 9, y + cy * 9, LANTERN_Z1],
        0.45,
        IRON_DEEP,
        { segments: 5 },
      );
    m.sphere(0, y, STREET_LAMP_LANTERN_Z - 2, 3, 3, 3.6, 0xfffbea, { segments: 10, rings: 6 });
    // The cap: a rim, a pointed roof and a finial.
    m.cylinder(0, y, LANTERN_Z1, LANTERN_Z1 + 1.6, 13, 13, STREET_LAMP_IRON, { segments: 16 });
    m.cylinder(0, y, LANTERN_Z1 + 1.6, LANTERN_Z1 + 9, 13, 0.6, STREET_LAMP_IRON, {
      segments: 16,
    });
    m.sphere(0, y, LANTERN_Z1 + 10.2, 1.4, 1.4, 1.6, IRON_DEEP, { segments: 8, rings: 5 });
  },
};
