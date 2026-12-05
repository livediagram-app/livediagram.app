// Graph-first authoring (docs/specs/015-api/mcp-server.md §4.7): turn a plain node/edge graph into
// canvas Element[] so a caller can express only the CONNECTION GRAPH —
// which nodes exist and what points at what — and let the layout engine
// (autoLayoutElements, run by the caller after this) do all positioning.
// This is the lowest-burden authoring path: no x/y/width/height, no anchor
// vocabulary, no arrow-endpoint shapes. Pure + reusable (the MCP server
// today; the public API can adopt it), so it lives in the document package
// beside the layout it feeds.
//
// Nodes become `shape` boxes at the origin (autoLayout repositions every
// connected node); edges become pinned arrows whose placeholder anchors
// autoLayout's reanchorArrow replaces with the best-facing sides. An edge
// referencing an unknown node id is dropped rather than producing an arrow
// to nowhere.

import { BOLD_EM } from '@liveworkspace/model-core/text-advance';
import { personCardText } from '@liveworkspace/model-core/person-card';
import type { ErShape } from '@liveworkspace/element-model/er-heads';
import { SHAPE_DEFAULT_SIZE } from './factories';
import { ARROW_THICKNESS_PX } from '@liveworkspace/element-model/arrow-style';
import { coerceShapeKind } from './validate';
import { ENTITY_MAX_FIELDS, ENTITY_MAX_TEXT, type EntityField } from './data-shapes';
import { entityHeight } from '@liveworkspace/model-core/entity-geometry';
import { ENTITY_KEY_LABELS } from '@liveworkspace/element-model/entity-fields';
import { C4_NODE, c4NodeElement, type C4NodeSpec } from './c4-look';
import { CAPTION_NODE, captionedSize, type CaptionSpec } from './graph-caption-node';
// `Element` is defined on the barrel (index.ts); a type-only import back into
// it is erased at runtime, so the cycle is harmless — the package's sanctioned
// pattern (auto-layout.ts does the same).
import type { ArrowElement, Element } from './index';

export type GraphNode = {
  // Stable id the edges reference. Must be unique within the graph.
  id: string;
  // The box's text. Optional — an unlabelled node is a bare box.
  label?: string;
  // A shape kind (square, diamond, cylinder, …). Off-vocabulary values
  // (e.g. "rectangle") are coerced to the nearest real kind; omitted =
  // "square", the default box.
  shape?: string;
  // Optional web address — becomes the element's URL link (docs/specs/020-import-export/mermaid.md:
  // Mermaid `click A "https://…"`).
  link?: string;
  // Optional detail behind the heading: becomes the element's note, which the
  // editor shows on the element (docs/specs/015-api/mcp-server.md §4.7).
  note?: string;
  // Field rows: the node becomes an entity (docs/specs/009-elements/entity.md), a titled record box, with
  // `label` as its title. What an ER import makes of each table
  // (docs/specs/020-import-export/mermaid.md).
  fields?: EntityField[];
  // A person's role: the node draws as the org-chart template's person card, the label (the name) in bold over it,
  // with a person glyph unless the node names its own icon.
  role?: string;
  // A block of exactly this size and no label: a nested group standing in its parent's layout
  // (auto-layout-cluster-nesting.ts), replaced by the group once placed. Never given by a caller.
  box?: { width: number; height: number };
};

export type GraphEdge = {
  // Node ids. An edge to/from an id with no matching node is dropped.
  from: string;
  to: string;
  // Optional edge label rendered on the arrow.
  label?: string;
  // Stroke flavour (docs/specs/020-import-export/mermaid.md): 'dashed' → a dashed stroke, 'thick' → the
  // thick width preset. Omitted = the default solid medium line.
  line?: 'solid' | 'dashed' | 'thick';
  // Arrowhead placement: which end(s) carry a head. Omitted = 'to', the
  // ordinary directed arrow.
  ends?: 'to' | 'none' | 'both' | 'from';
  // Head marker: 'circle' → hollow circle, 'cross' → the open-V head (the
  // closest marker to Mermaid's x terminal). Omitted = the filled triangle. The UML ends a PlantUML class diagram
  // draws (docs/specs/020-import-export/plantuml-import.md "Class"): 'triangle-hollow' inheritance, 'diamond'
  // composition, 'diamond-hollow' aggregation.
  head?: 'triangle' | 'circle' | 'cross' | 'triangle-hollow' | 'diamond' | 'diamond-hollow';
  // The ER ends (docs/specs/020-import-export/mermaid.md "ER diagram coverage"): each table's cardinality where the
  // line meets it, its start's and its end's. Set, they take over from `head`.
  er?: { from: ErShape; to: ErShape };
  // Turned round for the layout only (er-hub-first.ts): the arrow it lays out is turned back after, so the stored
  // relationship reads as written.
  turned?: true;
};

// A named cluster of nodes (docs/specs/020-import-export/mermaid.md: a Mermaid subgraph). Rendered as a
// `frame` shape drawn around its members and laid out as one block — see
// layoutClusteredGraph (auto-layout-clusters.ts). Optional and additive:
// callers that don't speak clusters (the MCP today) ignore it.
export type GraphCluster = {
  // Referenceable id — an edge may point at a cluster; the arrow pins to
  // its frame. Must not collide with a node id.
  id: string;
  // The frame's header label. Omitted = the id.
  label?: string;
  // Member node ids, and the ids of clusters nested in this one (up to GROUP_NEST_MAX deep). Unknown ids are
  // ignored; a node listed in two clusters belongs to the first.
  members: string[];
};

/** The deepest clusters nest (a group in a group in a group): graph input refuses more, a Mermaid import folds the
 *  rest into the third (auto-layout-cluster-nesting.ts lays them out). */
export const GROUP_NEST_MAX = 3;

export type DiagramGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters?: GraphCluster[];
};

// One edge → one pinned arrow, carrying the edge's style onto the arrow
// element's real stroke/ends/head fields. Placeholder anchors — the layout's
// reanchorArrow rewrites them to the sides that actually face. Shared by
// graphToElements and the cluster layout so the mapping can't diverge.
export function edgeToArrow(e: GraphEdge, id: string): ArrowElement {
  return {
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: e.from, anchor: 's' },
    to: { kind: 'pinned', elementId: e.to, anchor: 'n' },
    ...(e.label !== undefined ? { label: e.label } : {}),
    ...(e.line === 'dashed' ? { strokeStyle: 'dashed' as const } : {}),
    ...(e.line === 'thick' ? { strokeWidth: ARROW_THICKNESS_PX.thick } : {}),
    ...(e.ends && e.ends !== 'to' ? { arrowEnds: e.ends } : {}),
    ...(e.head === 'circle' ? { arrowheadShape: 'circle-hollow' as const } : {}),
    ...(e.head === 'cross' ? { arrowheadShape: 'line' as const } : {}),
    ...(e.head === 'triangle-hollow' || e.head === 'diamond' || e.head === 'diamond-hollow'
      ? { arrowheadShape: e.head }
      : {}),
    ...(e.er ? { arrowheadShape: e.er.to, arrowheadStartShape: e.er.from } : {}),
  };
}

// `makeEdgeId` mints each arrow's id (defaults to crypto.randomUUID, which
// exists in both the Worker and Node runtimes); injectable for
// deterministic tests.
// A box that fits its label (docs/specs/015-api/mcp-server.md §4.7 "Boxes fit their labels"): the
// shape's default size at least, widened to the label's estimated one-line
// width up to a cap, then taller by a line for each wrap past it. An estimate
// (no DOM here), tuned to the default label face at its default size; the
// layout's peer sizing then gives a whole tier the size its longest label
// needs. A diamond's text only fits its inner half, so it gets more room.
// The side of an unlabelled circle node (see graphToElements).
const DOT_SIZE = 28;
// A fork or join bar (a PlantUML activity's `fork` and `end fork`): a thin solid bar across the flow, as UML draws it.
// `bar` lies across a flow running down, `bar-upright` across one running right.
const BAR_LENGTH = 160;
const BAR_THICKNESS = 8;
// A branch's step and the gap beside it, as the flow layout spaces siblings (a step 180 wide, 56 apart).
const BAR_PER_BRANCH = 236;
const BAR_GAP = 56;
// Long enough to hold its branches' steps side by side while they are placed; fitted to their centres after
// (graph-bars.ts fitBars).
const barLength = (branches: number) => Math.max(BAR_LENGTH, branches * BAR_PER_BRANCH - BAR_GAP);
export const BAR_SHAPES: ReadonlySet<string> = new Set(['bar', 'bar-upright']);
const FINAL_STATE_SIZE = 34;
const CHAR_PX = 7.4;
// Capitals set about 30% wider than the average glyph CHAR_PX assumes, so an
// all-caps name ("TEAM_MEMBER", an ER table) was sized short and wrapped
// mid-word. Text length in average-glyph units.
const CAPS_WIDTH = 1.3;
// How wide `text` sets at `px`, estimated (no DOM here): what a header measures its caption with.
export const glyphWidth = (text: string, px: number) => glyphUnits(text) * px * GLYPH_EM;
const glyphUnits = (text: string) =>
  [...text].reduce((sum, ch) => sum + (ch >= 'A' && ch <= 'Z' ? CAPS_WIDTH : 1), 0);
const LINE_PX = 19;
const PAD_PX = 40;
const MAX_BOX_W = 240;

// The template look graph input wears (docs/specs/015-api/mcp-server.md §4.7 "The graph look"): boxes at the
// flowchart template's proportions, never the palette's 120×120 square, and one text size for every node, picked by
// the caller from how many nodes there are. The editor's own Mermaid import keeps the plain sizing.
// `fontPx` measures at a box's own label size in place of the look's (a box an edit adds at its own text size).
export type GraphLook = { textSize: 'sm' | 'md'; fontPx?: number };

// The smallest box per kind in the template look: wide and short like the template's steps. A kind not listed keeps
// its palette size (an actor is a figure with its name under it, a device a device).
const LOOK_FLOOR: Readonly<Partial<Record<string, { width: number; height: number }>>> = {
  square: { width: 180, height: 64 },
  stadium: { width: 180, height: 60 },
  diamond: { width: 180, height: 104 },
  parallelogram: { width: 200, height: 64 },
  hexagon: { width: 180, height: 72 },
  document: { width: 180, height: 80 },
  cylinder: { width: 140, height: 96 },
  cloud: { width: 180, height: 100 },
  trapezoid: { width: 180, height: 72 },
  circle: { width: 96, height: 96 },
};
// The widest a box grows before its label wraps, per text size: about eighteen characters a line.
const LOOK_MAX_W: Readonly<Record<GraphLook['textSize'], number>> = { sm: 240, md: 300 };
// Past this many lines at that width a box widens, by this much, so a long label reads as a paragraph, not a column.
const LONG_LABEL_LINES = 3;
const LONG_LABEL_WIDEN = 1.6;
// A label longer than this keeps its own size in the template look rather than setting its siblings' (sizedAlike):
// one sentence-long label would otherwise make every step of its kind as big as it.
const ALIKE_LABEL_MAX = 60;
// Average glyph width and line height as fractions of the font size (Inter at its label weight); CHAR_PX below is
// this at 14px.
const GLYPH_EM = 0.53;
const LINE_EM = 1.35;
export const LOOK_LINE_EM = LINE_EM;
export const LOOK_FONT_PX: Readonly<Record<GraphLook['textSize'], number>> = { sm: 14, md: 22 };

export function labelBoxSize(
  label: string | undefined,
  shape: string,
  look?: GraphLook,
  hasIcon = false,
  // In the look, the smallest box in place of the kind's: a box joining siblings starts at their size.
  floor?: { width: number; height: number },
): { width: number; height: number } {
  if (look) return lookBoxSize(label, coerceShapeKind(shape), look, hasIcon, floor);
  const base = SHAPE_DEFAULT_SIZE[coerceShapeKind(shape)];
  const text = (label ?? '').trim();
  if (!text) return { width: base.width, height: base.height };
  const roomy = shape === 'diamond' ? 1.45 : 1;
  // Line by line, as the look measures: the widest line sets the width, and each wraps on its own.
  const lineW = text.split('\n').map((l) => glyphUnits(l) * CHAR_PX * roomy);
  const width = Math.round(
    Math.min(MAX_BOX_W * roomy, Math.max(base.width, Math.max(...lineW) + PAD_PX)),
  );
  const lines = lineW.reduce((n, w) => n + Math.max(1, Math.ceil(w / (width - PAD_PX))), 0);
  const height = Math.round(Math.max(base.height, lines * LINE_PX + 28) * (lines > 1 ? roomy : 1));
  return { width, height };
}

// A box in the template look: the kind's floor, wider for a longer label up to the cap, then taller by a line for
// each wrap. A circle stays round and a diamond's text gets the room its inner half leaves.
function lookBoxSize(
  label: string | undefined,
  kind: string,
  look: GraphLook,
  hasIcon: boolean,
  given?: { width: number; height: number },
): { width: number; height: number } {
  const base = SHAPE_DEFAULT_SIZE[kind as keyof typeof SHAPE_DEFAULT_SIZE];
  const floor = given ?? LOOK_FLOOR[kind] ?? base;
  const text = (label ?? '').trim();
  if (!text) return { ...floor };
  const px = look.fontPx ?? LOOK_FONT_PX[look.textSize];
  // The wrap width grows with a larger font, so a line holds as many words; a label long enough to run past
  // LONG_LABEL_LINES lines at it is given a wider box (LONG_LABEL_WIDEN) rather than a tower of short lines, every
  // word kept (labels are no longer cut to a heading).
  const wrapAt = LOOK_MAX_W[look.textSize] * Math.max(1, px / LOOK_FONT_PX[look.textSize]);
  // An inline icon beside the label takes its glyph and gap (inlineIconMetrics: about 1.6 × the font, a third
  // of that again between).
  const iconRoom = hasIcon ? Math.round(px * 1.6 * 1.32) : 0;
  const roomy =
    kind === 'diamond' ? 1.5 : kind === 'parallelogram' || kind === 'hexagon' ? 1.15 : 1;
  // A label written over several lines is measured line by line: its widest line sets the width, and each wraps on its own.
  const lineW = text.split('\n').map((l) => glyphUnits(l) * px * GLYPH_EM * roomy);
  const textW = Math.max(...lineW) + iconRoom;
  const pad = 48;
  const linesAt = (w: number) =>
    lineW.reduce(
      (n, lw, i) => n + Math.max(1, Math.ceil((lw + (i === 0 ? iconRoom : 0)) / (w - pad))),
      0,
    );
  const maxW = linesAt(wrapAt * roomy) > LONG_LABEL_LINES ? wrapAt * LONG_LABEL_WIDEN : wrapAt;
  const width = Math.round(Math.min(maxW * roomy, Math.max(floor.width, textW + pad)));
  const lines = linesAt(width);
  const textH = lines * px * LINE_EM + 28;
  // A box joining siblings keeps their height while it holds the one line with room above and below.
  const siblingHolds = !!given && lines === 1 && given.height >= px * LINE_EM + 16;
  const height = siblingHolds
    ? given.height
    : Math.round(Math.max(floor.height, kind === 'diamond' ? textH * 1.6 : textH));
  if (kind === 'circle') {
    const side = Math.max(width, height);
    return { width: side, height: side };
  }
  return { width, height };
}

// An entity node: title-aligned top-left (the title otherwise sits centred over
// the rows), wide enough for its longest row, tall enough for every row.
function entityNode(n: GraphNode, raw: EntityField[]): Element {
  // Within the validator's budget (UTF-16 units), never ending on half an emoji.
  const clip = (t: string) => t.slice(0, ENTITY_MAX_TEXT).replace(/[\uD800-\uDBFF]$/, '');
  const fields = raw.slice(0, ENTITY_MAX_FIELDS).map((f) => ({
    name: clip(f.name),
    ...(f.type ? { type: clip(f.type) } : {}),
    ...(f.key ? { key: f.key } : {}),
  }));
  // A key takes the room its words took when they were written into the type (`uuid PK`): the gutter's
  // glyphs are about as wide, and the layout keeps the widths it was tuned on.
  const widest = Math.max(
    glyphUnits(n.label ?? ''),
    ...fields.map(
      (f) =>
        glyphUnits(f.name) +
        glyphUnits(f.type ?? '') +
        (f.key ? glyphUnits(` ${ENTITY_KEY_LABELS[f.key]}`) : 0) +
        2,
    ),
  );
  return {
    id: n.id,
    type: 'shape' as const,
    shape: 'entity' as const,
    x: 0,
    y: 0,
    width: Math.round(Math.min(360, Math.max(200, widest * CHAR_PX + PAD_PX))),
    height: entityHeight(fields.length, 'sm'),
    textSize: 'sm' as const,
    textAlignX: 'left' as const,
    textAlignY: 'top' as const,
    ...(n.label !== undefined ? { label: n.label } : {}),
    entityFields: fields,
    ...(n.note ? { note: n.note } : {}),
  };
}

// A node's link becomes a URL other viewers follow, so only a web or mail address is kept (the link picker's
// normaliseUrl, @liveworkspace/workbench/lib/url-safety, guards typed links the same way): a Mermaid
// `click A "javascript:..."` or a graph node's link from the API is dropped, never stored as a dead link badge.
const SAFE_LINK = /^(?:https?:|mailto:)/i;

export function graphToElements(
  graph: DiagramGraph,
  makeEdgeId: () => string = () => crypto.randomUUID(),
  look?: GraphLook,
): Element[] {
  const nodeIds = new Set(graph.nodes.map((n) => n.id));

  // A bar spans the branches it forks or joins: one step's width and gap a branch.
  const branches = new Map<string, number>();
  if (graph.nodes.some((n) => n.shape && BAR_SHAPES.has(n.shape))) {
    const outs = new Map<string, number>();
    const ins = new Map<string, number>();
    for (const e of graph.edges) {
      outs.set(e.from, (outs.get(e.from) ?? 0) + 1);
      ins.set(e.to, (ins.get(e.to) ?? 0) + 1);
    }
    for (const n of graph.nodes)
      branches.set(n.id, Math.max(outs.get(n.id) ?? 0, ins.get(n.id) ?? 0, 1));
  }
  const nodes: Element[] = graph.nodes.map((n) => {
    if (n.shape && BAR_SHAPES.has(n.shape)) {
      const upright = n.shape === 'bar-upright';
      const length = barLength(branches.get(n.id) ?? 1);
      return {
        id: n.id,
        type: 'shape' as const,
        shape: 'square' as const,
        x: 0,
        y: 0,
        width: upright ? BAR_THICKNESS : length,
        height: upright ? length : BAR_THICKNESS,
        colorPreset: 'solid',
        ...(n.note ? { note: n.note } : {}),
      };
    }
    const shape = coerceShapeKind(n.shape);
    // An unlabelled circle is a dot: a state diagram's start / end, or a
    // junction. Drawn at the default circle size it read as an empty box
    // waiting for text. Solid in the theme's accent via the preset binding,
    // which a theme walk resolves (docs/specs/020-import-export/mermaid.md).
    if (n.fields) return entityNode(n, n.fields);
    if (n.box)
      return { id: n.id, type: 'shape' as const, shape: 'frame' as const, x: 0, y: 0, ...n.box };
    // A C4 element (the c4 style, graph-c4.ts): its card or database at its own size.
    const c4 = (n as { [C4_NODE]?: C4NodeSpec })[C4_NODE];
    if (c4)
      return { ...c4NodeElement(n.id, n.label ?? '', c4), ...(n.note ? { note: n.note } : {}) };
    // A circle named under itself (graph-captions.ts): placed as the circle and its name together.
    const caption = (n as { [CAPTION_NODE]?: CaptionSpec })[CAPTION_NODE];
    if (caption)
      return {
        id: n.id,
        type: 'shape' as const,
        shape,
        x: 0,
        y: 0,
        ...captionedSize(caption),
        label: n.label ?? '',
        [CAPTION_NODE]: caption,
        ...(n.note ? { note: n.note } : {}),
      } as Element;
    // A final state is its bullseye, a little larger than the start's dot so the ring reads.
    if ((shape === 'circle' || shape === 'final-state') && !(n.label ?? '').trim()) {
      const size = shape === 'final-state' ? FINAL_STATE_SIZE : DOT_SIZE;
      return {
        id: n.id,
        type: 'shape' as const,
        shape,
        x: 0,
        y: 0,
        width: size,
        height: size,
        colorPreset: 'solid',
        ...(n.note ? { note: n.note } : {}),
      };
    }
    const role = n.role?.trim();
    const hasIcon = !!(n as { icon?: string }).icon || !!role;
    // A person card is as wide as its wider line, each measured as it is drawn (personRuns): the name bold at md (the
    // headless estimate's bold widening, BOLD_EM), the role at the card's own size; and a line taller than one.
    const sized = role
      ? labelBoxSize(
          n.label,
          shape,
          { textSize: 'md', fontPx: Math.round(LOOK_FONT_PX.md * BOLD_EM) },
          hasIcon,
        )
      : labelBoxSize(n.label, shape, look, hasIcon);
    const width = role
      ? Math.max(sized.width, labelBoxSize(role, shape, look, hasIcon).width)
      : sized.width;
    const height = role
      ? sized.height + Math.round(LOOK_FONT_PX[look?.textSize ?? 'sm'] * 1.4)
      : sized.height;
    return {
      id: n.id,
      type: 'shape' as const,
      shape,
      x: 0,
      y: 0,
      width,
      height,
      // One fixed size for every node's text, the size labelBoxSize measures
      // against. The default 'scale' fills each box, so a short heading came
      // out huge beside a long one set small.
      textSize: look?.textSize ?? ('sm' as const),
      // An actor's name sits under its figure, as the palette's does (shape-factory.ts): centred, "Users" was written
      // across the stick figure's arms.
      ...(shape === 'actor' ? { textAlignY: 'bottom' as const } : {}),
      ...(role
        ? {
            ...personCardText(n.label ?? '', role),
            ...((n as { icon?: string }).icon ? {} : { iconId: 'user' }),
          }
        : n.label !== undefined
          ? { label: n.label }
          : {}),
      ...(n.link !== undefined && SAFE_LINK.test(n.link.trim())
        ? { link: { kind: 'url' as const, url: n.link.trim() } }
        : {}),
      ...(n.note ? { note: n.note } : {}),
    };
  });

  const arrows: Element[] = graph.edges
    .filter((e) => nodeIds.has(e.from) && nodeIds.has(e.to))
    .map((e) => edgeToArrow(e, makeEdgeId()));

  return [...(look ? sizedAlike(nodes) : nodes), ...arrows];
}

// In the template look, the boxes of one kind share one size, the largest any of them needs, as a template's steps
// do: a step whose label wrapped stood taller than its neighbours, and the column read as ragged.
function sizedAlike(nodes: Element[]): Element[] {
  const size = new Map<string, { width: number; height: number }>();
  for (const el of nodes) {
    if (el.type !== 'shape' || !LOOK_FLOOR[el.shape] || !el.label) continue;
    if (el.label.length > ALIKE_LABEL_MAX) continue;
    const was = size.get(el.shape) ?? { width: 0, height: 0 };
    size.set(el.shape, {
      width: Math.max(was.width, el.width),
      height: Math.max(was.height, el.height),
    });
  }
  return nodes.map((el) => {
    const alike = el.type === 'shape' && el.label ? size.get(el.shape) : undefined;
    // A long label's box keeps its own size, at least its siblings'.
    return alike && el.type === 'shape'
      ? {
          ...el,
          width: Math.max(el.width, alike.width),
          height: Math.max(el.height, alike.height),
        }
      : el;
  });
}
