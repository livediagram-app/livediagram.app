// Which dimensions a view offers (explorer-filters.md "Dimensions"): the chip row's and the grammar's. Pure.

import { LENS_DIMENSIONS, type LensDimension } from './dimensions';
import { dimensionAvailable } from './parse';
import type { LensContext } from './types';

/** The dimensions this view offers: Opens in while the list shows every app, Space on aggregate views only,
 *  Template when the host has families. */
// What Offline's list doesn't keep, so it can't be filtered by (a typed token still reads, and matches nothing).
const LOCAL_UNKNOWN: ReadonlySet<LensDimension> = new Set(['template', 'made-by', 'mode']);

export function availableDimensions(context: LensContext): LensDimension[] {
  return LENS_DIMENSIONS.filter(
    (dimension) =>
      (dimension !== 'opens-in' || !context.oneApp) &&
      (dimension !== 'space' || context.view === 'aggregate') &&
      !(context.local && LOCAL_UNKNOWN.has(dimension)) &&
      dimensionAvailable(dimension, context),
  );
}
