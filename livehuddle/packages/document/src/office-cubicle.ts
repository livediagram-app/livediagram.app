// The Cubicle Divider (docs/specs/009-elements/cubicle-divider.md): a free-standing fabric office partition, drawn to
// its size along its longer side as a Fence is, in the furniture's vocabulary (seating.ts), which both renderers paint
// (the editor's GardenSizedView and svg-render-faces). Running across it is seen front on: the fabric panel, its
// aluminium rail and end caps, two legs on their feet. Running down it is seen from above: the panel's top under its
// rail, a foot across each end and the near end's face. Pure: no React, no DOM.

import type { FurniturePart } from './seating';
import { ellipse, path, rect } from './furniture-parts';
import { longRun } from '@livehuddle/avatar/water-crossing';

/** The colours that keep whatever the theme: the felt (the fill recolours it) and the aluminium frame. */
export const CUBICLE_TONES = {
  /** A soft blue-grey felt, the panel's colour when it has no fill of its own. */
  fabric: '#7b8aa3',
  aluminium: '#d3d9e0',
  aluminiumDeep: '#8c97a5',
} as const;

const T = CUBICLE_TONES;

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * A Cubicle Divider's drawing, in its own px (its box's): the panel along its longer side. Parts with no fill of their
 * own take the seat colour the renderer passes, the fabric.
 */
export function cubicleDividerParts(width: number, height: number): FurniturePart[] {
  if (width <= 0 || height <= 0) return [];
  const { horizontal, length, across } = longRun(width, height);
  return horizontal ? frontOn(length, across) : fromAbove(length, across);
}

// Front on: the floor's shadow, the legs and feet, the fabric panel, a seam along its middle, the rail along its top
// and down both ends, and a glint on the rail.
function frontOn(L: number, H: number): FurniturePart[] {
  const rail = Math.max(1.6, H * 0.09);
  const footH = Math.max(1.6, H * 0.08);
  const panelBottom = H - Math.max(3.5, H * 0.2);
  const cap = Math.min(2.5, L * 0.03);
  const inset = Math.min(Math.max(8, L * 0.12), L / 3);
  const legW = Math.max(1.4, Math.min(3, L * 0.02));
  const footW = Math.min(Math.max(8, H * 0.7), L / 3);
  const parts: FurniturePart[] = [
    ellipse('shadow', n(L / 2), n(H - footH), n(L / 2 - 2), n(footH * 0.9)),
  ];
  for (const x of [inset, L - inset]) {
    parts.push(
      rect(
        'panel',
        n(x - legW / 2),
        n(panelBottom - 1),
        n(legW),
        n(H - footH - panelBottom + 1),
        0.5,
        T.aluminiumDeep,
      ),
    );
    parts.push(
      rect(
        'panel',
        n(x - footW / 2),
        n(H - footH - 0.4),
        n(footW),
        n(footH),
        n(footH / 2),
        T.aluminium,
      ),
    );
  }
  parts.push(
    rect('panel', n(cap), n(rail * 0.6), n(L - 2 * cap), n(panelBottom - rail * 0.6), 1.2),
  );
  // The fabric's stitched seam along its middle and a deeper band at its foot, where the panel meets its base rail.
  parts.push(path('rail', `M${n(cap + 2)} ${n((rail + panelBottom) / 2)}H${n(L - cap - 2)}`));
  parts.push(
    rect(
      'mark',
      n(cap),
      n(panelBottom - Math.max(1.2, H * 0.05)),
      n(L - 2 * cap),
      n(Math.max(1.2, H * 0.05)),
      0.6,
      T.aluminiumDeep,
    ),
  );
  parts.push(rect('panel', 0, 0, n(cap), n(panelBottom), 0.8, T.aluminium));
  parts.push(rect('panel', n(L - cap), 0, n(cap), n(panelBottom), 0.8, T.aluminium));
  parts.push(rect('panel', 0, 0, n(L), n(rail), n(rail / 2), T.aluminium));
  parts.push(path('glint', `M${n(cap + 2)} ${n(rail * 0.35)}H${n(L - cap - 2)}`));
  return parts;
}

// From above: a soft shadow down its length, a foot across each end, the panel's narrow fabric top between its end
// caps, the rail down its middle over it, and the near end's face showing at the bottom.
function fromAbove(L: number, W: number): FurniturePart[] {
  const a = W / 2;
  const t = Math.max(1.5, W * 0.16);
  const footHalf = Math.max(t + 1, W * 0.42);
  const footD = Math.max(1.6, Math.min(3, L * 0.03));
  const inset = Math.min(Math.max(8, L * 0.12), L / 3);
  const end = Math.min(Math.max(4, W * 0.5), L * 0.25);
  const parts: FurniturePart[] = [
    ellipse('shadow', n(a + 1), n(L / 2), n(Math.max(t, W * 0.3)), n(L / 2 - 1)),
  ];
  for (const y of [inset, L - inset])
    parts.push(
      rect(
        'panel',
        n(a - footHalf),
        n(y - footD / 2),
        n(2 * footHalf),
        n(footD),
        n(footD / 2),
        T.aluminium,
      ),
    );
  parts.push(rect('panel', n(a - t), 0, n(2 * t), n(L - end), 1));
  parts.push(rect('face', n(a - t), n(L - end), n(2 * t), n(end), 0.8));
  parts.push(rect('panel', n(a - t * 0.45), 0, n(t * 0.9), n(L - end), n(t * 0.45), T.aluminium));
  parts.push(rect('panel', n(a - t), n(L - end - 1), n(2 * t), 1.6, 0.6, T.aluminiumDeep));
  return parts;
}
