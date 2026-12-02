// A created tab's own elements, normalised and fitted (docs/specs/015-api/mcp-server.md §4.7 "Labels are kept whole"):
// each box is grown to its longest word and its wrapped lines, what stood past it making room, as a `replace` fits a
// new one. Created as given, a Wardley map's 150 by 44 boxes at the default text size broke "Recommend" / "ations"
// and cut "Book catalogue data" top and bottom (run b09). Circles that cross are drawn see-through (run b02).

import {
  normaliseElements,
  seeThroughOverlaps,
  widenToLabels,
  withNewButtonModes,
  type Element,
} from '@livediagram/document';

export function createdElements(elements: readonly unknown[]): Element[] {
  return seeThroughOverlaps(
    widenToLabels(withNewButtonModes(normaliseElements([...elements]) as Element[])),
  );
}
