// Selection duplication (docs/specs/008-canvas/canvas-and-palette.md + docs/specs/008-canvas/arrow-to-arrow.md arrow-to-arrow): copy a set
// of elements with fresh ids, and arrows re-pinned to the copies. Split from
// factories.ts so that file stays purely the per-element creation
// factories; re-exported from ./index so the public surface is
// unchanged.

import {
  isBoxed,
  type RetiredArrowElement,
  type BoxedElement,
  type Element,
  type ElementId,
} from './index';
import { remapElementRefs as sharedRemapElementRefs } from '@liveworkspace/model-core/id-remap';

// What a COPY drops rather than inherits. EVERY copy path must spread this: the set duplication below, and the
// editor's hand-rolled single / multi duplicate paths. It exists precisely because "the one place copies happen"
// turned out to be three places.
//
// A copy is also nobody's addition (docs/specs/013-workspace/share-roles.md): `addedBy` never rides along, so an
// Editor's copy of a Participant's sticky is not that Participant's to delete. A Participant's own copy is stamped
// afresh by the room.
// What belongs to the original rather than to the shape, so no copy carries it: a comment thread is a conversation
// about that element, a retired element's `responses` were people's answers cast in a session (docs/specs/002-project-scope/not-in-livehuddle.md "Retired elements"),
// and an assigned action is work handed to a person under its own id (docs/specs/012-collaboration/assigned-actions.md
// "A copy doesn't carry the action"): a duplicate under the same id is a second action nobody assigned, which the
// timeline never sees added. An Arcade Machine's High Scores (docs/specs/009-elements/social-pieces.md "High Scores",
// "Copies") are a competition among the people at that machine, under their names: a copied machine starts empty.
// The clipboard strips the same list on the way out (stripIdentity in apps/editor). Every other stored field of a
// retired element rides along with a copy untouched.
export const ORIGINAL_ONLY_FIELDS = [
  'commentThread',
  'responses',
  'action',
  'actions',
  'arcadeScores',
  'whiteboardMarks',
] as const;

// An element's link and note are attachments livehuddle no longer offers (docs/specs/002-project-scope/
// not-in-livehuddle.md "Comments, actions, links and notes"): a stored one stays on its element, but no copy carries
// it, so a copy, a duplicate or a paste never adds one. A link card's link is the card itself and a retired
// annotation's note is its marker, so those two keep theirs.
export function droppedAttachments(el: Element): ('link' | 'note')[] {
  const out: ('link' | 'note')[] = [];
  if ('link' in el && el.type !== 'link-card') out.push('link');
  if ('note' in el && el.type !== 'annotation') out.push('note');
  return out;
}

export function freshCopyFields(el: Element): {
  addedBy?: undefined;
  commentThread?: undefined;
  responses?: undefined;
  action?: undefined;
  actions?: undefined;
  arcadeScores?: undefined;
  whiteboardMarks?: undefined;
  link?: undefined;
  note?: undefined;
} {
  const fresh: { addedBy?: undefined; link?: undefined; note?: undefined } & {
    [K in (typeof ORIGINAL_ONLY_FIELDS)[number]]?: undefined;
  } = {};
  if ('addedBy' in el) fresh.addedBy = undefined;
  for (const field of ORIGINAL_ONLY_FIELDS) if (field in el) fresh[field] = undefined;
  for (const field of droppedAttachments(el)) fresh[field] = undefined;
  return fresh;
}

// Duplicate every element whose id is in `ids`:
// - Boxed elements get fresh ids and a position offset of (dx, dy).
// - Arrows whose both endpoints are pinned to ids inside the set get fresh
//   ids with endpoints remapped to the duplicates.
//
// Returns the new elements plus a map of old → new ids so callers can wire
// extra arrows (e.g. a connector from the original to the duplicate).
//
// `existing` is what an uncopied end may stay pinned to: the ids already on the
// tab the copies land on. It defaults to every id in `elements`, which is that
// tab for a duplicate; a paste passes the tab's own ids, because the clipboard
// elements it merges in are not on the tab (an arrow hung off a copied arrow
// that was dropped kept naming it, and was drawn at the canvas origin).
export function duplicateElements(
  elements: Element[],
  ids: ReadonlySet<ElementId>,
  dx: number,
  dy: number,
  existing?: ReadonlySet<ElementId>,
): { newElements: Element[]; idMap: Map<ElementId, ElementId> } {
  const idMap = new Map<ElementId, ElementId>();
  const newBoxed: BoxedElement[] = [];

  for (const el of elements) {
    if (!ids.has(el.id) || !isBoxed(el)) continue;
    const newId = crypto.randomUUID();
    idMap.set(el.id, newId);
    newBoxed.push({ ...el, id: newId, x: el.x + dx, y: el.y + dy, ...freshCopyFields(el) });
  }

  const existingIds = existing ?? new Set(elements.map((e) => e.id));

  // Decide which arrows copy, and mint their new ids into idMap BEFORE
  // building any copy: an on-arrow endpoint (docs/specs/008-canvas/arrow-to-arrow.md) can only follow
  // its target's duplicate if that duplicate's id is already known when
  // the endpoint is remapped. (Minting inline at push time left idMap
  // arrow-less, so every copied arrow-on-arrow connection stayed pinned
  // to the ORIGINAL arrow — or, cross-tab, to a dangling id.)
  // An arrow copies when it's explicitly in the duplicated set, OR when
  // both endpoints pin to elements that were duplicated — so a connector
  // between two copied elements rides along even if the marquee didn't
  // catch the arrow itself.
  let arrowsToCopy: RetiredArrowElement[] = [];
  for (const el of elements) {
    if (el.type !== 'arrow') continue;
    const bothEndsDuplicated =
      el.from.kind === 'pinned' &&
      el.to.kind === 'pinned' &&
      idMap.has(el.from.elementId) &&
      idMap.has(el.to.elementId);
    if (!ids.has(el.id) && !bothEndsDuplicated) continue;
    idMap.set(el.id, crypto.randomUUID());
    arrowsToCopy.push(el);
  }

  // Settle droppability to a FIXPOINT before building any copy: an arrow
  // whose endpoint can't resolve (its pin target neither copies nor
  // exists) is dropped, and dropping it can strand another copied
  // arrow's on-arrow endpoint (docs/specs/008-canvas/arrow-to-arrow.md) that had already resolved to its
  // duplicate — which would commit an endpoint pointing at an arrow that
  // never gets created (rendered at the canvas origin, then persisted).
  // Repeat until no arrow drops, so every surviving remap is final.
  const endpointResolvable = (end: RetiredArrowElement['from']): boolean => {
    if (end.kind === 'free') return true;
    if (end.kind === 'on-arrow') return idMap.has(end.arrowId) || existingIds.has(end.arrowId);
    return idMap.has(end.elementId) || existingIds.has(end.elementId);
  };
  for (;;) {
    const surviving = arrowsToCopy.filter(
      (el) => endpointResolvable(el.from) && endpointResolvable(el.to),
    );
    if (surviving.length === arrowsToCopy.length) break;
    for (const el of arrowsToCopy) {
      if (!surviving.includes(el)) idMap.delete(el.id);
    }
    arrowsToCopy = surviving;
  }

  // Re-point one endpoint of a duplicated arrow: a FREE end translates by
  // (dx, dy) so a free-floating arrow copies in place like any boxed
  // element; a PINNED end follows its duplicate when the target was
  // copied, otherwise keeps the original pin (still a real element, so no
  // orphan). A pin to an element that's gone entirely (e.g. a cross-tab
  // paste where the target wasn't carried over) returns null and the
  // whole arrow is skipped rather than left dangling.
  const remapEndpoint = (end: RetiredArrowElement['from']): RetiredArrowElement['from'] | null => {
    if (end.kind === 'free') return { kind: 'free', x: end.x + dx, y: end.y + dy };
    // Connected to another arrow's line (docs/specs/008-canvas/arrow-to-arrow.md): follow the duplicate when
    // the target arrow was copied too, else keep the original, else drop.
    if (end.kind === 'on-arrow') {
      const dupArrow = idMap.get(end.arrowId);
      if (dupArrow) return { kind: 'on-arrow', arrowId: dupArrow, t: end.t };
      return existingIds.has(end.arrowId) ? end : null;
    }
    const dup = idMap.get(end.elementId);
    if (dup) return { kind: 'pinned', elementId: dup, anchor: end.anchor };
    return existingIds.has(end.elementId) ? end : null;
  };

  const newArrows: RetiredArrowElement[] = [];
  for (const el of arrowsToCopy) {
    const from = remapEndpoint(el.from);
    const to = remapEndpoint(el.to);
    // A dropped arrow must leave idMap too — callers use the map to
    // select / wire the duplicates, and a phantom id would dangle.
    if (!from || !to) {
      idMap.delete(el.id);
      continue;
    }
    // Spread the source so styling (stroke, ends, dash, arrowhead, curve,
    // label) survives the copy; only the id + endpoints are replaced.
    newArrows.push({ ...el, id: idMap.get(el.id)!, from, to });
  }

  // Element-to-element references on the BOXED copies, rewired last because
  // they need the finished idMap (a portal's partner may be an arrow's id).
  //
  // These were missed for a long time, and the failure was quiet in the way
  // duplicate bugs usually are: the copy looked right and behaved wrong.
  // Duplicating a linked pair of portals gave you two portals that both stepped
  // through to the originals. Paste made it worse, because a
  // cross-tab paste points those ids at elements that are not in the tab at
  // all.
  //
  // A reference to something OUTSIDE the copied set is left alone: only
  // references whose target was itself copied follow the copy.
  const rewired = newBoxed.map((el) => {
    let next = { ...el };
    // portalTarget (docs/specs/009-elements/portal-element.md) lives on the shape element only, so narrow before
    // reaching for it.
    if (next.type === 'shape') {
      const shape = { ...next };
      if (shape.portalTarget !== undefined) {
        const mapped = idMap.get(shape.portalTarget);
        if (mapped !== undefined) shape.portalTarget = mapped;
      }
      next = shape;
    }
    // An element link pointing AT a copied element follows the copy too. The
    // tab id is deliberately untouched: a link is to an element on a named
    // tab, and duplicating within that tab does not change which tab it is.
    if (next.link?.kind === 'element') {
      const mapped = idMap.get(next.link.elementId);
      if (mapped !== undefined) next = { ...next, link: { ...next.link, elementId: mapped } };
    }
    return next;
  });

  return { newElements: [...rewired, ...newArrows], idMap };
}

// The element-id fields this product's elements hold besides an arrow's ends: a portal's partner
// (docs/specs/009-elements/portal-element.md).
const ELEMENT_REF_FIELDS = ['portalTarget'] as const;

// Re-point element-to-element references after a caller renamed some element ids (old to new in `idMap`), by the
// shared walk (`@liveworkspace/model-core/id-remap`). duplicateElements has its own richer pass (offsets, dropping
// unresolvable arrows) and stays separate.
export const remapElementRefs = <E extends Element>(
  elements: E[],
  idMap: Map<ElementId, ElementId>,
): E[] => sharedRemapElementRefs(elements, idMap, ELEMENT_REF_FIELDS);

// Re-point tab and element links (and Tab Windows) after a whole file is copied with fresh tab ids.
export { remapTabLinks } from '@liveworkspace/model-core/id-remap';
