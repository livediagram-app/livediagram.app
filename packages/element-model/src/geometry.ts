import { arrowLabelAnchor } from './arrow-path';
import { arrowStyleOf } from './arrow-style';
import {
  isBoxed,
  type Anchor,
  type BoxedElement,
  type Element,
  type ElementId,
  type Endpoint,
} from './element';
import { anchorLayoutPoint } from './anchor-layouts';
import { entityFieldPoint } from '@liveworkspace/model-core/entity-geometry';
import { anchorFraction, anchorLiesOn, offeredAnchors } from './anchors';
import { rotatePoint, type Point, type Rect } from '@liveworkspace/model-core/geometry-primitives';
import { anchorOutline, connectorBox, projectOntoOutline } from './shape-outline';

// --- Geometry helpers ------------------------------------------------------

// The dependency-free primitives (Point, Rect, clamp, rect tests, unions)
// live in a leaf module so modules that must not import the barrel at
// runtime (shadow.ts, web-components.ts) can still share them.
export * from '@liveworkspace/model-core/geometry-primitives';

// Works on any boxed element since they share x/y/width/height. When the
// element carries a `rotation`, the anchor is rotated about the
// element's centre so a pinned arrow lands on the visually-rotated edge,
// not the pre-rotation position. Every pinned endpoint (rendering) and
// snapToAnchor (pinning) resolve through here, so they stay consistent.
//
// For non-rectangular shapes the anchor is first projected onto the shape's
// real outline (so a connector touches a diamond's edge, not the empty bbox
// corner) before any rotation is applied.
export function anchorPosition(element: BoxedElement, anchor: Anchor): Point {
  const box = connectorBox(element);
  const { fx, fy } = anchorFraction(anchor);
  let local: Point = { x: box.x + fx * box.width, y: box.y + fy * box.height };
  // A face-placed anchor (triangle, hexagon, parallelogram, trapezoid) sits
  // at its own point along a drawn face, already on the outline.
  const placed =
    box === element && element.type === 'shape' ? anchorLayoutPoint(element.shape, anchor) : null;
  // Project onto the shape's real outline only when the connector box IS the
  // element box: a Technology icon's mark is a plain rounded square, so its
  // box anchors are already on the visible edge.
  const outline = box === element && !placed ? anchorOutline(element) : null;
  if (placed) {
    local = { x: box.x + (placed[0] / 100) * box.width, y: box.y + (placed[1] / 100) * box.height };
  } else if (outline) {
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const projected = projectOntoOutline(outline, centre, local);
    if (projected) local = projected;
    // An actor's name sits under its feet: a connector leaving downward starts past it, as under a tech icon's
    // caption, rather than at the feet and through the name.
    if (
      element.type === 'shape' &&
      element.shape === 'actor' &&
      element.label &&
      (element.textAlignY ?? 'middle') === 'bottom' &&
      anchorLiesOn(anchor, 's')
    )
      local = { x: local.x, y: element.y + element.height };
  } else if (box !== element && element.label) {
    // Tech icon with a caption: the caption sits between the mark and the
    // element edge on its side, so the anchors on THAT side push out to the
    // element edge — a connector leaving toward the caption starts past the
    // text (under a bottom caption, above a top one, beyond a left/right
    // one) instead of crossing it. The other sides stay on the chip.
    const alignX = element.textAlignX ?? 'center';
    const alignY = element.textAlignY ?? 'bottom';
    if (alignX === 'left' && anchorLiesOn(anchor, 'w')) {
      local = { x: element.x, y: local.y };
    } else if (alignX === 'right' && anchorLiesOn(anchor, 'e')) {
      local = { x: element.x + element.width, y: local.y };
    } else if (alignX === 'center' && alignY === 'bottom' && anchorLiesOn(anchor, 's')) {
      local = { x: local.x, y: element.y + element.height };
    } else if (alignX === 'center' && alignY !== 'bottom' && anchorLiesOn(anchor, 'n')) {
      local = { x: local.x, y: element.y };
    }
  }
  const rotation = element.rotation ?? 0;
  if (!rotation) return local;
  // Rotation is about the ELEMENT's centre (that's how the canvas rotates
  // the whole box, mark included), not the connector box's own centre.
  return rotatePoint(
    local,
    { x: element.x + element.width / 2, y: element.y + element.height / 2 },
    rotation,
  );
}

// `anchor` when the element offers it, else the offered anchor nearest its
// point (first in table order on a tie): what a quick-connect from a side
// without anchors, such as a triangle's top, pins to.
export function nearestOfferedAnchor(element: BoxedElement, anchor: Anchor): Anchor {
  const offered = offeredAnchors(element);
  if (offered.includes(anchor)) return anchor;
  const from = anchorPosition(element, anchor);
  let best = offered[0] ?? anchor;
  let bestD = Infinity;
  for (const a of offered) {
    const p = anchorPosition(element, a);
    const d = (p.x - from.x) ** 2 + (p.y - from.y) ** 2;
    if (d < bestD - 1e-9) {
      bestD = d;
      best = a;
    }
  }
  console.debug(`[arrow-anchors] remap element=${element.id} ${anchor}->${best}`);
  return best;
}

export function centreOf(el: BoxedElement): Point {
  const box = connectorBox(el);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

// An id -> element lookup. Callers that resolve many endpoints over
// the same element set (every arrow on a render, every arrow on a
// marquee sweep) build this once and pass it instead of the raw
// array, turning each endpoint resolution from an O(n) `find` into an
// O(1) `get`.
// Generic, so a product's index holds its own elements (each binds `ElementIndex` to its union in its index.ts).
export type ElementIndex<E extends Element = Element> = ReadonlyMap<ElementId, E>;

// `instanceof Map` alone narrows a ReadonlyMap to Map<any, any>.
export const isElementIndex = <E extends Element>(
  elements: readonly E[] | ElementIndex<E>,
): elements is ElementIndex<E> => elements instanceof Map;

export function buildElementIndex<E extends Element>(elements: readonly E[]): Map<ElementId, E> {
  const index = new Map<ElementId, E>();
  for (const el of elements) index.set(el.id, el);
  return index;
}

// Accepts either the raw element array or a prebuilt index; an array is looked up through its
// cached index (elementIndexFor), so a per-element loop over one board stays O(n).
// One id index per element list, built on first ask and reused while the list is the same array, as
// `elementGridFor` keeps one grid (board arrays are never mutated in place): resolving the ends of
// every arrow on a board then looks ids up instead of scanning the list once per end.
const indexCache = new WeakMap<readonly Element[], Map<ElementId, Element>>();
export function elementIndexFor<E extends Element>(elements: readonly E[]): ElementIndex<E> {
  let index = indexCache.get(elements);
  if (!index) {
    index = buildElementIndex(elements);
    indexCache.set(elements, index);
  }
  return index as unknown as ElementIndex<E>;
}

export function endpointPosition(
  endpoint: Endpoint,
  elements: Element[] | ElementIndex,
  // Internal recursion guard: an `on-arrow` endpoint resolves through the
  // target arrow's own endpoints, which could themselves be `on-arrow`. Bail
  // after a few hops so a pathological cycle can't recurse forever.
  depth = 0,
): Point {
  if (endpoint.kind === 'free') return { x: endpoint.x, y: endpoint.y };
  const index = isElementIndex(elements) ? elements : elementIndexFor(elements);
  const lookup = (id: ElementId): Element | undefined => index.get(id);
  if (endpoint.kind === 'on-arrow') {
    if (depth > 4) return { x: 0, y: 0 };
    const target = lookup(endpoint.arrowId);
    if (!target || target.type !== 'arrow') return { x: 0, y: 0 };
    const from = endpointPosition(target.from, elements, depth + 1);
    const to = endpointPosition(target.to, elements, depth + 1);
    return arrowLabelAnchor(
      arrowStyleOf(target),
      from,
      to,
      target.from,
      target.to,
      target.curveOffset,
      target.elbowOffset,
      { t: endpoint.t, offset: 0 },
      target.curvePoints,
    );
  }
  const target = lookup(endpoint.elementId);
  if (!target || !isBoxed(target)) return { x: 0, y: 0 };
  if (endpoint.field !== undefined) {
    const onField = fieldEndPosition(target, endpoint.anchor, endpoint.field);
    if (onField) return onField;
  }
  return anchorPosition(target, endpoint.anchor);
}

// A field-pinned end on an entity (docs/specs/009-elements/entity.md "Field to field"): the left or right
// edge, level with the field's row, turned with the element. Null (the plain anchor applies) on any other
// element, on a top or bottom anchor, or for a field that is not drawn.
export function fieldEndPosition(
  element: BoxedElement,
  anchor: Anchor,
  field: number,
): Point | null {
  if (element.type !== 'shape' || element.shape !== 'entity') return null;
  const side = anchorLiesOn(anchor, 'w') ? 'w' : anchorLiesOn(anchor, 'e') ? 'e' : null;
  if (!side) return null;
  const local = entityFieldPoint(element, side, field, element.entityFields?.length ?? 0);
  if (!local) return null;
  const rotation = element.rotation ?? 0;
  if (!rotation) return local;
  return rotatePoint(
    local,
    { x: element.x + element.width / 2, y: element.y + element.height / 2 },
    rotation,
  );
}

export function elementBounds(element: Element, elements: Element[]): Rect {
  if (isBoxed(element)) {
    return { x: element.x, y: element.y, width: element.width, height: element.height };
  }
  const from = endpointPosition(element.from, elements);
  const to = endpointPosition(element.to, elements);
  return {
    x: Math.min(from.x, to.x),
    y: Math.min(from.y, to.y),
    width: Math.abs(to.x - from.x),
    height: Math.abs(to.y - from.y),
  };
}
