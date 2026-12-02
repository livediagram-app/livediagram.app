// The plates the canvas last laid its line labels on (docs/specs/008-canvas/canvas-and-palette.md "Zoom & pan"), by
// arrow, so a fit frames them without laying every label out a second time. The canvas's pass (useArrowLabelLayouts)
// publishes each arrow's plate, or null for none; a later pass over the same arrow object overwrites it, so what is
// read is the latest pass's. Weakly held: an arrow edited away drops its entry with it.

import type { ArrowLabelLayout } from '@liveworkspace/element-model/arrow-label-layout';

const plates = new WeakMap<object, ArrowLabelLayout | null>();

/** Records an arrow's plate as a pass laid it out (none = null). */
export function publishLabelPlate(arrow: object, plate: ArrowLabelLayout | null): void {
  plates.set(arrow, plate);
}

/** The arrow's plate as the canvas last laid it: null for none, undefined when no pass has seen this arrow. */
export function publishedLabelPlate(arrow: object): ArrowLabelLayout | null | undefined {
  return plates.get(arrow);
}
