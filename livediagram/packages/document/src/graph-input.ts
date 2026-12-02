// The MCP's graph-first input (docs/specs/015-api/mcp-server.md §4.7): a node/edge graph, or the same
// thing written as Mermaid, turned into laid-out elements. Three things happen
// here that the shared graph code doesn't do on its own:
//
//  - Labels are kept whole: a long one wraps and its box grows to hold it (graph-authoring.ts), and a long edge
//    label wraps on its line. Only past GRAPH_LABEL_MAX characters is a label shortened, its full text moved into
//    the node's note and the shortening said in the reply's notes. The editor's own Mermaid import never
//    shortens: what a person typed is theirs.
//  - The layout is chosen: flow (with or without groups, through the
//    clustered layout), tree or mindmap, in the requested direction.
//  - The arrows get their routing (lines), defaulting per style.

import { isRetiredShapeKind, retiredKindRefusal } from './retired-elements';
import {
  autoLayoutElements,
  type LayoutDirection,
  type LayoutStyle,
} from '@liveworkspace/element-model/auto-layout';
import { sweepEdgelessNodes } from './auto-layout-clusters';
import { GROUP_NEST_MAX, layoutNestedGraph } from './auto-layout-cluster-nesting';
import { headingsWhole } from './label-fit';
import { groupNestingError } from './graph-group-nesting';
import { withOrthogonalBends } from '@liveworkspace/element-model/arrow-orthogonal';
import { withoutNotches } from './graph-notches';
import type { ArrowStyle } from '@liveworkspace/element-model/arrow-style';
import {
  graphToElements,
  type GraphCluster,
  type GraphEdge,
  type GraphLook,
} from './graph-authoring';
import {
  applyRoutes,
  isFlowchart,
  routeLoops,
  sideRejoins,
  sideStepEdges,
  spreadChannels,
  stackBuses,
  stackedParents,
  straightenSpine,
  withTones,
  type LookNode,
  type Routes,
} from './graph-look';
import { placeElbowLabels } from './graph-look-labels';
import { uncrossLines } from './graph-look-uncross';
import { ROUTER_BUDGET } from './orthogonal-router';
import { loopSelfEdges } from './graph-self-loops';
import { partParallelRuns } from './graph-parallel-runs';
import { tierOptions } from './graph-tiers';
import { drawnCrossings, drawnScore, layoutScore, straightCrossings } from './graph-crossings';
import {
  elementsFit,
  routeFoldReturns,
  samePlaces,
  WRAP_DRAWN_CROSS_COST,
  wrapToScreen,
  type FoldReturn,
} from './graph-wrap';
import { withHeaderAndKey, type GraphKey } from './graph-header';
import { layoutLanes } from './graph-lanes';
import { wrapLanes } from './graph-lanes-wrap';
import { branchExits, withExactEnds, withExactStarts } from './graph-branches';
import { layoutCycle } from './graph-cycle';
import { layoutMindmapGraph } from './graph-mindmap';
import { layoutStormGraph } from './graph-storm';
import { C4_DESCRIPTION_MAX, layoutC4Graph } from './graph-c4';
import { MERMAID_UNSUPPORTED_ERROR, parseMermaid, unreadMermaidLines } from './mermaid';
import { turnBack } from './er-hub-first';
import {
  afterWord,
  isSequenceDiagram,
  parseSequenceDiagram,
  SEQUENCE_MAX_ITEMS,
  SEQUENCE_MAX_PARTICIPANTS,
  type SequenceDiagram,
} from './mermaid-sequence';
import { layoutSequence } from './sequence-layout';
import { graphTooLargeError } from './graph-limits';
import { turnedLayout } from './graph-turn';
import { unloopedFlow } from './graph-back-edges';
import { FOLD_MIN_GAIN, foldWins, type DrawnFold } from './graph-fold-guard';
import { endStatesOf, onOuterRow } from './graph-sink';
import { isBoxed, type BoxedElement, type Element } from './index';

// Labels are capped in graph-label-cap.ts; both kept exported from here for every importer.
export { capLabel, GRAPH_LABEL_MAX } from './graph-label-cap';
export { samePlaces } from './graph-wrap';
import { capLabel, GRAPH_LABEL_MAX } from './graph-label-cap';

// A node may name its group itself (`group`), as well as or instead of being
// listed in the group's `members`: the natural shape for a model to write.
// The c4 style reads three more (graph-c4.ts): the C4 element a node is, its technology and what it does.
export type GraphInputNode = LookNode & {
  group?: string;
  esKind?: string;
  c4Kind?: string;
  tech?: string;
  description?: string;
};

// The layouts graph input offers: the editor's three, and two of its own (docs/specs/015-api/mcp-server.md §4.7).
export type GraphStyle = LayoutStyle | 'lanes' | 'cycle' | 'storm' | 'sequence' | 'c4';

export type GraphInput = {
  // A heading and a muted caption above the drawing, and a key of the shapes it uses (graph-header.ts).
  title?: string;
  subtitle?: string;
  key?: GraphKey;
  nodes: GraphInputNode[];
  edges: GraphEdge[];
  // A group may list other groups among its members, or name its own parent with `group`, as a node does: groups nest
  // up to GROUP_NEST_MAX deep (auto-layout-cluster-nesting.ts).
  groups?: (Omit<GraphCluster, 'members'> & { members?: string[]; group?: string })[];
  direction?: 'down' | 'right';
  style?: GraphStyle;
  lines?: ArrowStyle;
  // A sequence diagram read from Mermaid (mermaid-sequence.ts); style sequence draws it, else its nodes and edges.
  sequence?: SequenceDiagram;
};

// Up to this many nodes a graph's text is `md`, the template's size; past it `sm`, so a large system still fits.
export { LOOK_MD_MAX_NODES } from '@liveworkspace/model-core/look-size';
import { LOOK_MD_MAX_NODES } from '@liveworkspace/model-core/look-size';
// Auto direction lays a graph out both ways up to this size (two layouts' cost) and keeps the one that, folded,
// fits the screen larger (graph-wrap.ts); past it, down.
const AUTO_DIRECTION_MAX_NODES = 150;
// How much a tiered system diagram is preferred over a flow whose lines cross as often or more.
const TIERS_PREFERENCE = 1.25;
// How near the best straight-line score a candidate layout must come to be drawn and compared.
const DRAW_NEAR = 0.75;
// How many tier arrangements are drawn to compare (more for a small system: arrangements counting alike straight
// draw with far more or fewer crossings), and how many more straight crossings than the flow's they may have.
const TIERS_DRAWN = 2;
const TIERS_DRAWN_SMALL = 4;
const TIERS_SMALL_MAX_NODES = 32;
// The fewest ranks of a group's chain one fold inside its frame holds.
const GROUP_WRAP_MIN_RANKS = 2;
const TIERS_SLACK = 4;
// Past this many straight crossings in its best tiers, a system is a tangle: only those tiers are drawn.
const TANGLED_CROSSINGS = 16;

// The graph with every label within the cap: a node label over it keeps its
// heading and hands its full text to the note (ahead of any note given); an
// edge label over it is shortened, an arrow having no note. Both are said in the notes (graphInputNotes).
export function conciseGraph(input: GraphInput): GraphInput {
  return {
    ...input,
    groups: withNodeGroups(input)?.map((g) =>
      g.label ? { ...g, label: capLabel(g.label).label } : g,
    ),
    nodes: input.nodes.map(({ group: _group, ...n }) => {
      if (!n.label) return n;
      const { label, cut } = capLabel(n.label);
      if (!cut) return { ...n, label };
      const full = n.label.replace(/\s+/g, ' ').trim();
      return { ...n, label, note: n.note ? `${full}\n\n${n.note}` : full };
    }),
    edges: input.edges.map((e) => (e.label ? { ...e, label: capLabel(e.label).label } : e)),
  };
}

// The groups with every node's own `group`, and every group's own `group` (its parent), folded into members. A group
// id no group declares is created, labelled with the id.
function withNodeGroups(input: GraphInput): GraphCluster[] | undefined {
  const tagged = [...input.nodes, ...(input.groups ?? [])].filter((n) => n.group);
  if (!input.groups && tagged.length === 0) return undefined;
  // A member listed twice is one member: a lane draws a copy of each member it lists, so a repeat was drawn twice
  // under one id.
  const groups = (input.groups ?? []).map(({ group: _parent, ...g }) => ({
    ...g,
    members: [...new Set(g.members ?? [])],
  }));
  for (const n of tagged) {
    let g = groups.find((x) => x.id === n.group);
    if (!g) {
      g = { id: n.group!, label: n.group!, members: [] };
      groups.push(g);
    }
    if (!g.members.includes(n.id)) g.members.push(n.id);
  }
  return groups;
}

const DEFAULT_LINES: Record<GraphStyle, ArrowStyle> = {
  flow: 'angled',
  tree: 'angled',
  mindmap: 'curved',
  lanes: 'angled',
  cycle: 'curved',
  storm: 'straight',
  sequence: 'straight',
  c4: 'angled',
};

// Laid-out elements for a graph: capped, positioned in the chosen style and direction, worn in the template look
// (graph-look.ts: sizes, tones, side steps, loops round the outside, elbows), with its title and key. Groups force the
// flow style (the clustered layout is layered) unless the style is lanes, where each group is a lane.
// `makeEdgeId` names the arrows the edges become; random ids when omitted. `wholeLabels` keeps every label as
// written, for the editor's Mermaid import: text a person pasted is theirs, not cut to a heading.
export function layoutGraph(
  input: GraphInput,
  // `footHeadings` lays each group's heading band at its foot (the c4 style's boundaries, graph-c4.ts).
  // `keepDirection` draws the direction asked even when the other crosses clearly fewer lines (graph-turn.ts): a
  // comparison of directions must see each as asked.
  options: LayoutGraphOptions & { keepDirection?: boolean } = {},
): Element[] {
  const { keepDirection, ...rest } = options;
  // Each drawing names its arrows alike: the ids the first drew, replayed for the turned one.
  const named: string[] = [];
  const replay = (): LayoutGraphOptions => {
    if (!rest.makeEdgeId) return rest;
    const next = rest.makeEdgeId;
    let i = 0;
    return { ...rest, makeEdgeId: () => (named[i++] ??= next()) };
  };
  const laid = layoutGraphAs(input, replay());
  // A C4 level keeps its direction (its boundaries' headings sit at their foot), as does a person's own paste.
  const keep = keepDirection || rest.footHeadings || rest.wholeLabels;
  const turn = keep ? null : (g: GraphInput) => layoutGraphAs(g, replay());
  return turnedLayout(input, laid, turn);
}

type LayoutGraphOptions = {
  makeEdgeId?: () => string;
  wholeLabels?: boolean;
  footHeadings?: boolean;
};

function layoutGraphAs(input: GraphInput, options: LayoutGraphOptions): Element[] {
  const { makeEdgeId, wholeLabels, footHeadings } = options;
  // A sequence diagram: lifelines and messages in order (sequence-layout.ts), from Mermaid or the graph itself.
  if (input.style === 'sequence') {
    const diagram = input.sequence ?? sequenceFromGraph(input);
    return layoutSequence(input.title ? { ...diagram, title: input.title } : diagram, {
      ...(input.subtitle ? { subtitle: input.subtitle } : {}),
      ...(makeEdgeId ? { makeId: makeEdgeId } : {}),
    });
  }
  // An event-storming board is paper only: notes on lanes, no arrows, no heading (graph-storm.ts). A note's label is
  // its content, kept whole as a sticky's always is, so it skips the heading cap.
  if (input.style === 'storm') return layoutStormGraph(input);
  // A C4 level: the flow layout in the C4 look, its groups C4 boundaries and a key of its kinds (graph-c4.ts).
  if (input.style === 'c4')
    return layoutC4Graph(
      input,
      makeEdgeId ? { makeEdgeId } : {},
      (g, o) => layoutGraph(g, { ...o, ...(wholeLabels ? { wholeLabels } : {}) }),
      capLabel,
    );
  const g = wholeLabels ? { ...input, groups: withNodeGroups(input) } : conciseGraph(input);
  // The heading and key the drawing opens with: a layout is judged with them, as the editor opens it.
  const header = {
    ...(g.title ? { title: g.title } : {}),
    ...(g.subtitle ? { subtitle: g.subtitle } : {}),
    ...(g.key ? { key: g.key, flowchart: isFlowchart(g.nodes) } : {}),
  };
  const direction =
    g.direction === 'right'
      ? ('LR' as const)
      : g.direction === 'down'
        ? ('TB' as const)
        : undefined;
  const asked = g.style ?? 'flow';
  const style: GraphStyle = g.groups?.length && asked !== 'lanes' ? 'flow' : asked;
  const look: GraphLook = { textSize: g.nodes.length <= LOOK_MD_MAX_NODES ? 'md' : 'sm' };
  const graph = {
    nodes: g.nodes,
    edges: g.edges,
    clusters: g.groups as GraphCluster[] | undefined,
  };
  const flat = style === 'flow' ? sideStepEdges(g.nodes, g.edges) : new Set<string>();
  // A tree's leaf groups stack under their parent, the compact org chart (graph-look.ts); run across the page, a
  // family is already a column, so none stack.
  const stacked =
    style === 'tree' && direction !== 'LR' ? stackedParents(g.nodes, g.edges) : new Set<string>();
  // Every candidate layout names its arrows from one sequence: whichever is kept, its ids are the ones a single
  // layout would have given (e1, e2, … for the lint), not the ones left after the candidates before it.
  const named: string[] = [];
  const replayIds = makeEdgeId
    ? () => {
        let i = 0;
        return () => {
          named[i] ??= makeEdgeId();
          return named[i++]!;
        };
      }
    : () => undefined;
  const withIds = () => {
    const ids = replayIds();
    return ids ? { makeEdgeId: ids } : {};
  };
  const flowLayout = (dir: LayoutDirection, wrapGroups = false, edges = graph.edges) =>
    layoutNestedGraph(edges === graph.edges ? graph : { ...graph, edges }, {
      direction: dir,
      look,
      flatEdges: flat,
      ...withIds(),
      ...(footHeadings ? { footHeadings } : {}),
      ...(wrapGroups
        ? {
            wrapMembers: (members: BoxedElement[], lines: Element[]) =>
              wrapToScreen([...members, ...lines], dir, {
                minRanks: GROUP_WRAP_MIN_RANKS,
              }).elements.filter(isBoxed),
          }
        : {}),
    });
  let flowDir: LayoutDirection = direction ?? 'TB';
  // A flow without groups runs its main path down one line, side steps beside it, then folds to fit the screen
  // (graph-wrap.ts); with groups, it folds between them, each group whole.
  const placedFlow = (dir: LayoutDirection): Element[] =>
    g.groups?.length
      ? flowLayout(dir)
      : straightenSpine(flowLayout(dir), g.nodes, g.edges, flat, dir);
  // Tones, line style and the angled routing: what every layout goes through once placed.
  const finish = (placed: Element[], folds: FoldReturn[], dir: LayoutDirection): Element[] => {
    let laid = withTones(placed, g.nodes, g.edges);
    // A tree shows belonging, not flow: its lines carry no heads, as the org-chart template's do, unless an edge asks.
    if (style === 'tree') {
      const asked = new Set(g.edges.filter((e) => e.ends).map((e) => `${e.from}->${e.to}`));
      laid = laid.map((el) =>
        el.type === 'arrow' &&
        el.from.kind === 'pinned' &&
        el.to.kind === 'pinned' &&
        !asked.has(`${el.from.elementId}->${el.to.elementId}`)
          ? { ...el, arrowEnds: 'none' as const }
          : el,
      );
    }
    const lines = g.lines ?? DEFAULT_LINES[style];
    // A mind map and a cycle draw their own connectors.
    if (lines !== 'straight' && style !== 'cycle' && style !== 'mindmap')
      laid = laid.map((el) => (el.type === 'arrow' ? { ...el, arrowStyle: lines } : el));
    // Angled lines bend twice (down, across, down), the org-chart shape, along the flow; edges back to an earlier
    // rank then go round the outside instead.
    const axis = style === 'lanes' ? 'LR' : dir;
    if (lines === 'angled') {
      // Across lanes, a step's exits leave by different sides: a decision's, or any step's that branches.
      if (style === 'lanes') laid = branchExits(laid, { axis });
      // Trunks and buses (graph-branches.ts); then, down a flow, a step's exits that keep their own start
      // leave by different sides.
      laid = withExactEnds(laid);
      if (style === 'flow') laid = branchExits(laid, { axis, eligible: (a) => !a.exactStart });
      laid = spreadChannels(withOrthogonalBends(laid, axis), axis);
      // Anchors first, every pass; then each routed arrow's bends from its final, fanned ends.
      const routes: Routes = new Map();
      if (style === 'flow' && !g.groups?.length && isFlowchart(g.nodes))
        laid = sideRejoins(laid, axis, routes);
      if (stacked.size) laid = stackBuses(laid, stacked, routes);
      // A fold's returns run along their gaps, not round the outside as the loops do.
      const routed = folds.length ? new Set([...flat, ...folds.map((r) => r.key)]) : flat;
      // A large drawing is drawn several ways to choose from: each way's router gets half the steps.
      const steps = g.nodes.length > TIERS_SMALL_MAX_NODES ? ROUTER_BUDGET / 2 : ROUTER_BUDGET;
      if (style === 'flow' || style === 'lanes')
        laid = routeLoops(laid, axis, routed, routes, steps, folds.length ? flat : undefined);
      laid = routeFoldReturns(laid, folds, routes);
      // Then each plain elbow still crossing other lines takes a way round, where one crosses fewer.
      // A small drawing only: past TIERS_SMALL_MAX_NODES the routing already spends the most of its budget.
      if ((style === 'flow' || style === 'lanes') && g.nodes.length <= TIERS_SMALL_MAX_NODES)
        laid = uncrossLines(laid, routes);
      // Straightened first, so each label is placed on the line as it is drawn.
      laid = placeElbowLabels(
        partParallelRuns(loopSelfEdges(withoutNotches(applyRoutes(laid, routes)))),
      );
    }
    return laid;
  };
  // The lines that turn from one fold of a wrapped flow into the next (graph-wrap.ts).
  let returns: FoldReturn[] = [];
  let laid: Element[];
  // Whether the flow's candidates were already finished, to choose between them as they are drawn.
  let finished = false;
  if (style === 'mindmap') laid = layoutMindmapGraph(graph, { look, makeEdgeId });
  else if (style === 'lanes')
    // Lanes run across the page, folded into bands when that fits the screen clearly better (graph-lanes-wrap.ts).
    ({ elements: laid, returns } = wrapLanes(layoutLanes(graph, { look, makeEdgeId })));
  else if (style === 'cycle') laid = layoutCycle(graph, { look, makeEdgeId });
  else if (style === 'flow') {
    // Auto direction: a flowchart reads down the page, as the template does; anything else takes whichever
    // direction, folded, fits a landscape screen larger (docs/specs/015-api/mcp-server.md §4.7 "Layout choices").
    // A system diagram may sit in tiers instead (graph-tiers.ts); a flowchart and a C4 level never do. Of the
    // candidates, the one that fits the screen largest, less what its crossing lines cost, is kept.
    const dirs: LayoutDirection[] =
      direction || isFlowchart(g.nodes) || g.nodes.length > AUTO_DIRECTION_MAX_NODES
        ? [flowDir]
        : ['TB', 'LR'];
    const ends = !g.groups?.length && g.nodes.length <= TIERS_SMALL_MAX_NODES ? endStatesOf(g) : [];
    const candidates: {
      elements: Element[];
      returns: FoldReturn[];
      dir: LayoutDirection;
      tiers?: boolean;
      // An end state moved to the outer row (graph-sink.ts): kept only where it crosses fewer lines.
      sink?: boolean;
      // A fold judged by where its lines cross as drawn (graph-fold-guard.ts).
      fold?: DrawnFold;
    }[] = [];
    for (const dir of dirs) {
      const placed = placedFlow(dir);
      const plain = wrapToScreen(placed, dir);
      candidates.push({ ...plain, dir });
      // A small flow without groups is also folded where its lines crossing a fold kept it whole, judged as drawn if it
      // opens large enough (graph-fold-guard.ts); and ordered without its lines back (graph-back-edges.ts).
      if (!g.groups?.length && g.nodes.length <= TIERS_SMALL_MAX_NODES) {
        const folded = wrapToScreen(placed, dir, { crossCost: WRAP_DRAWN_CROSS_COST });
        const plainFit = elementsFit(withHeaderAndKey(plain.elements, header));
        if (elementsFit(withHeaderAndKey(folded.elements, header)) >= plainFit * FOLD_MIN_GAIN)
          candidates.push({ ...folded, dir, fold: { plainFit, spans: folded.spans } });
        const unlooped = unloopedFlow(placed, g.edges, dir, (forward) =>
          straightenSpine(flowLayout(dir, false, forward), g.nodes, forward, flat, dir),
        );
        const moved = unlooped && wrapToScreen(unlooped, dir);
        if (moved && !samePlaces(moved.elements, plain.elements))
          candidates.push({ ...moved, dir });
      }
      // A small grouped flow is also drawn with each group's own long chain folded inside its frame, unless no
      // group folds (the same drawing, not worth routing twice).
      if (g.groups?.length && g.nodes.length <= TIERS_SMALL_MAX_NODES) {
        const folded = wrapToScreen(flowLayout(dir, true), dir);
        if (!samePlaces(folded.elements, plain.elements)) candidates.push({ ...folded, dir });
      }
    }
    // A small state machine's many-input end states on the outer row too, the way the flow fits best (graph-sink.ts).
    if (ends.length) {
      const dir = candidates.reduce((a, b) =>
        layoutScore(b.elements) > layoutScore(a.elements) ? b : a,
      ).dir;
      const outer = onOuterRow(placedFlow(dir), ends, dir);
      candidates.push({ ...wrapToScreen(outer, dir), dir, sink: true });
    }
    // Tiers run down the page unless the caller turned the flow across.
    if (!footHeadings && !isFlowchart(g.nodes)) {
      // The best few arrangements by the straight count, each drawn below: routing alone shows which crosses least.
      const drawnTiers = g.nodes.length <= TIERS_SMALL_MAX_NODES ? TIERS_DRAWN_SMALL : TIERS_DRAWN;
      const options = tierOptions(graph, { axis: flowDir, look, ...withIds() }, drawnTiers) ?? [];
      // Drawn only when, counted straight between the boxes, its lines cross no more than the flow's: routing a
      // tangled candidate costs more than the rest of the choice, and it could not win.
      const straight = Math.min(...candidates.map((c) => straightCrossings(c.elements)));
      const sifted = options.filter((tiers) => straightCrossings(tiers) <= straight + TIERS_SLACK);
      // A tangle (even its best tiers crossing more than TANGLED_CROSSINGS lines straight) has only its best tiers
      // drawn: its options differ by little, and each drawn costs most of the choice.
      const tangled = Math.min(...sifted.map(straightCrossings)) > TANGLED_CROSSINGS;
      for (const tiers of tangled ? sifted.slice(0, 1) : sifted)
        candidates.push({ elements: headingsWhole(tiers), returns: [], dir: flowDir, tiers: true });
    }
    // Each finished, so the choice sees the lines as they are drawn: the one that opens largest with its heading and
    // key, as legible as it reads at that zoom and less what its crossing lines cost (drawnScore), is kept. Tiers draw a system as architects do, so they are
    // preferred (TIERS_PREFERENCE) wherever their lines cross no more than the flow's.
    // Only the flows whose straight-line score (layoutScore) comes near the best flow's are drawn: routing is most of
    // the cost, and one far behind before routing does not catch up. The tiers, already sifted above, always are.
    const pre = candidates.map((c) => layoutScore(c.elements));
    const bars = pre.filter(
      (_, i) => !(['tiers', 'sink', 'fold'] as const).some((k) => candidates[i]![k]),
    );
    const top = Math.max(...bars); // (a drawn fold may lose by where its lines cross: it sets no bar)
    // With tiers to compare, only the best flow is drawn beside them: drawing is most of the cost.
    const hasTiers = candidates.some((c) => c.tiers);
    const draw = (c: (typeof candidates)[number]) => {
      const els = finish(c.elements, c.returns, c.dir);
      const crossings = candidates.length > 1 ? drawnCrossings(els) : 0;
      return { els, crossings, dir: c.dir, tiers: c.tiers, sink: c.sink, fold: c.fold };
    };
    const kept = candidates.filter(
      (c, i) => c.tiers || pre[i]! >= top * (hasTiers ? 1 : DRAW_NEAR),
    );
    // The flows first (the tiers are judged against their crossings), then each tiers option in turn.
    // An end state on the outer row is drawn only when the flows as placed cross at all: it can win only by crossing
    // fewer (it comes last among the flows, as among the candidates).
    const flows = kept.filter((c) => !c.tiers && !c.sink).map(draw);
    const fewestAsPlaced = Math.min(...flows.map((d) => d.crossings));
    if (fewestAsPlaced > 0) flows.push(...kept.filter((c) => c.sink).map(draw));
    const fewest = Math.min(...flows.map((d) => d.crossings));
    let best: Element[] | null = null;
    let bestScore = -1;
    // Among equal scores the earlier candidate wins, as in drawing order.
    let bestAt = -1;
    const beats = (s: number, at: number) => s > bestScore || (s === bestScore && at < bestAt);
    const judge = (d: ReturnType<typeof draw>, at: number) => {
      if (d.sink && d.crossings >= fewestAsPlaced) return;
      const fit = elementsFit(withHeaderAndKey(d.els, header));
      if (d.fold && !foldWins(d.els, fit, d.fold, d.dir)) return;
      const s =
        drawnScore(fit, d.crossings) * (d.tiers && d.crossings <= fewest ? TIERS_PREFERENCE : 1);
      if (beats(s, at)) [best, bestScore, bestAt, flowDir] = [d.els, s, at, d.dir];
    };
    flows.forEach((d, i) => judge(d, i));
    // Each tiers option by the best it could score (with no crossing: drawing moves no box, so its fit is known
    // before), most promising first; one that could not beat the best drawn so far is not drawn, routing being most
    // of the cost.
    const options = kept
      .map((c, at) => ({ c, at }))
      .filter(({ c }) => c.tiers)
      .map((o) => ({
        ...o,
        ceiling:
          drawnScore(elementsFit(withHeaderAndKey(o.c.elements, header)), 0) * TIERS_PREFERENCE,
      }))
      .sort((p, q) => q.ceiling - p.ceiling || p.at - q.at);
    for (const { c, at, ceiling } of options) if (beats(ceiling, at)) judge(draw(c), at);
    laid = best!;
    finished = true;
  } else
    laid = sweepEdgelessNodes(
      autoLayoutElements(graphToElements(graph, makeEdgeId, look), {
        direction,
        // The one style left by here (storm returned early; flow, mindmap, lanes and cycle have their own).
        style: 'tree',
        stackedParents: stacked,
        // Boxes keep their label-fitted sizes, as in the flow layout.
        fixedSizeIds: new Set(graph.nodes.map((n) => n.id)),
      }),
    );
  if (!finished) laid = finish(laid, returns, flowDir);
  // A flow's starts sit exactly on their anchors where nothing else fans there (graph-branches.ts).
  const turned = turnBack(laid, g.edges);
  return withHeaderAndKey(style === 'flow' ? withExactStarts(turned) : turned, {
    ...header,
    ...(makeEdgeId ? { makeId: makeEdgeId } : {}),
  });
}

// The same graph from Mermaid, through the editor's own importer: its direction
// and subgraphs become `direction` and `groups`.
export function graphFromMermaid(
  text: string,
):
  | { ok: true; graph: GraphInput; notes?: string[]; folded?: number; unread?: string[] }
  | { ok: false; error: string } {
  if (isSequenceDiagram(text)) {
    const read = parseSequenceDiagram(text);
    return read.ok
      ? { ok: true, graph: { nodes: [], edges: [], style: 'sequence', sequence: read.diagram } }
      : read;
  }
  // Mermaid's front matter (`---` / `title: …` / `---`) heads the diagram, as `title` does on a graph.
  const front = /^\s*---\r?\n([\s\S]*?)\r?\n---\s*\r?\n/.exec(text);
  const title = front
    ? front[1]!
        .split(/\r?\n/)
        .map((l) => afterWord(l.trim(), 'title', ':'))
        .find((t) => !!t)
        ?.replace(/^["']|["']$/g, '')
    : undefined;
  const parsed = parseMermaid(front ? text.slice(front[0].length) : text);
  if (!parsed.ok) return parsed;
  const notes = [
    ...(parsed.folded
      ? [
          `${parsed.folded} subgraph${parsed.folded === 1 ? '' : 's'} nested deeper than ${GROUP_NEST_MAX} folded into ${parsed.folded === 1 ? 'its' : 'their'} outer group`,
        ]
      : []),
    ...(parsed.unread ? [unreadMermaidLines(parsed.unread)] : []),
  ];
  return {
    ok: true,
    graph: {
      ...(title ? { title: title.slice(0, 120) } : {}),
      nodes: parsed.graph.nodes,
      edges: parsed.graph.edges,
      groups: parsed.graph.clusters,
      direction: parsed.direction === 'LR' ? 'right' : 'down',
    },
    // Said, not dropped: what the drawing cannot keep of what the Mermaid asked, and the lines it could not read
    // (mermaid.md). The counts come too, for the editor's import report.
    ...(notes.length ? { notes } : {}),
    ...(parsed.folded ? { folded: parsed.folded } : {}),
    ...(parsed.unread ? { unread: parsed.unread } : {}),
  };
}

// A sequence from a graph: its nodes the participants (a node shaped actor a stick figure), its edges the messages in
// order, a dashed edge a reply. An edge naming no node is dropped, as on every other style: kept, its end had no
// lifeline to stand on and was stored at x NaN.
function sequenceFromGraph(input: GraphInput): SequenceDiagram {
  const ids = new Set(input.nodes.map((n) => n.id));
  return {
    participants: input.nodes.map((n) => ({
      id: n.id,
      label: n.label ?? n.id,
      ...(n.shape === 'actor' ? { actor: true } : {}),
      ...(n.icon ? { icon: n.icon } : {}),
    })),
    items: input.edges
      .filter((e) => ids.has(e.from) && ids.has(e.to))
      .map((e) => ({
        kind: 'message' as const,
        from: e.from,
        to: e.to,
        label: e.label ?? '',
        style: e.line === 'dashed' ? ('reply' as const) : ('call' as const),
      })),
  };
}

// A tool's graph-shaped input, from whichever of `graph` / `mermaid` it gave:
// the graph, nothing (the call used elements or a template), or an error that
// names what Mermaid supports.
// What a graph asks that it cannot be drawn as, said rather than dropped: an id naming both a node and a group, groups
// that nest in a loop, too deep or on a lanes graph, a node in two groups, and a node in no lane on a lanes graph (it
// went to an unlabelled lane of its own).
// The first id given twice in `ids`, or undefined.
function repeatedId(ids: readonly string[]): string | undefined {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) return id;
    seen.add(id);
  }
  return undefined;
}

export function graphShapeError(graph: GraphInput): string | undefined {
  // A sequence drawn from nodes and edges is held to the caps a Mermaid sequence is (mermaid.md "Sequence diagrams"):
  // its nodes are the participants, its edges the messages.
  if (
    graph.style === 'sequence' &&
    !graph.sequence &&
    (graph.nodes.length > SEQUENCE_MAX_PARTICIPANTS || graph.edges.length > SEQUENCE_MAX_ITEMS)
  )
    return `a sequence graph is too large: up to ${SEQUENCE_MAX_PARTICIPANTS} participants (nodes) and ${SEQUENCE_MAX_ITEMS} messages (edges)`;
  // A node never draws as a piece that moved to livehuddle (docs/specs/009-elements/retired-elements.md).
  for (const n of graph.nodes)
    if (isRetiredShapeKind(n.shape)) return `node "${n.id}": ${retiredKindRefusal(n.shape)}`;
  // Each node and each group becomes an element of its id, so no id can name two of either.
  const twiceNode = repeatedId(graph.nodes.map((n) => n.id));
  if (twiceNode !== undefined)
    return `node id "${twiceNode}" is used twice: give each node its own id`;
  const twiceGroup = repeatedId((graph.groups ?? []).map((g) => g.id));
  if (twiceGroup !== undefined)
    return `group id "${twiceGroup}" is used twice: give each group its own id`;
  const groupIds = new Set((graph.groups ?? []).map((g) => g.id));
  // Each node and each group becomes an element of its id, so one id cannot name both.
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const shared = [
    ...groupIds,
    ...[...graph.nodes, ...(graph.groups ?? [])].flatMap((n) => (n.group ? [n.group] : [])),
  ].find((id) => nodeIds.has(id));
  if (shared !== undefined)
    return `id "${shared}" names both a node and a group: nodes and groups share one set of ids; give each its own`;
  const nesting = groupNestingError(withNodeGroups(graph) ?? [], {
    lanes: graph.style === 'lanes',
  });
  if (nesting) return nesting;
  if (graph.style !== 'lanes') return undefined;
  // A lane draws its own copy of each node it lists, so a node in two lanes would be drawn twice under one id.
  const laneOf = new Map<string, string>();
  for (const g of withNodeGroups(graph) ?? []) {
    for (const m of new Set(g.members)) {
      const other = laneOf.get(m);
      if (other !== undefined)
        return `node "${m}" is in two lanes, "${other}" and "${g.id}": a lanes graph puts each node in one lane`;
      laneOf.set(m, g.id);
    }
  }
  const laned = new Set(laneOf.keys());
  const loose = graph.nodes.filter((n) => !laned.has(n.id)).map((n) => `"${n.id}"`);
  return loose.length
    ? `a lanes graph puts every node in a lane: ${loose.slice(0, 5).join(', ')}${loose.length > 5 ? ` and ${loose.length - 5} more` : ''} in no group`
    : undefined;
}

// What an agent is told of a diagram type it cannot draw. The editor's message says sequence diagrams are out, as its
// import refuses them; the agents' input draws them, so it names them among the types it takes.
export const MERMAID_AGENT_UNSUPPORTED_ERROR =
  'Only Mermaid flowcharts (graph / flowchart), state diagrams (stateDiagram), ER diagrams (erDiagram) and sequence diagrams (sequenceDiagram) are supported, not class, gantt or other diagram types.';

// The most of one kind a note lists by name before it counts the rest.
const NOTE_NAMES_MAX = 5;
const named = (names: readonly string[]) =>
  names.slice(0, NOTE_NAMES_MAX).join(', ') +
  (names.length > NOTE_NAMES_MAX ? ` and ${names.length - NOTE_NAMES_MAX} more` : '');
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// What the drawing of a graph leaves out of what was asked, said rather than dropped (mcp-server.md §4.7 "What a
// graph leaves out"): an edge naming no node or group is not drawn, a node label over GRAPH_LABEL_MAX is shortened with its
// full text in the node's note, and a long edge label is shortened. A caller told nothing took the diagram for complete.
export function graphInputNotes(graph: GraphInput): string[] {
  const notes: string[] = [];
  const ids = new Set([
    ...graph.nodes.map((n) => n.id),
    ...(graph.groups ?? []).map((g) => g.id),
    ...graph.nodes.flatMap((n) => (n.group ? [n.group] : [])),
  ]);
  const loose = graph.edges.filter((e) => !ids.has(e.from) || !ids.has(e.to));
  if (loose.length)
    notes.push(
      `${count(loose.length, 'edge')} left out, naming no node or group: ` +
        named(loose.map((e) => `${e.from} → ${e.to}`)),
    );
  // A sequence message stays whole, and an event-storming note holds its whole text.
  if (graph.style === 'sequence' || graph.style === 'storm') return notes;
  const headed = graph.nodes.filter((n) => n.label && capLabel(n.label).cut);
  if (headed.length)
    notes.push(
      `${count(headed.length, 'node label')} over ${GRAPH_LABEL_MAX} characters shortened, the full text kept in ` +
        `the node's note: ${named(headed.map((n) => `${n.id} reads "${capLabel(n.label!).label}"`))}`,
    );
  const cut = graph.edges.filter((e) => e.label && capLabel(e.label).cut && !loose.includes(e));
  if (cut.length)
    notes.push(
      `${count(cut.length, 'edge label')} over ${GRAPH_LABEL_MAX} characters shortened: ` +
        named(cut.map((e) => `${e.from} → ${e.to} reads "${capLabel(e.label!).label}"`)),
    );
  // A C4 card's description is drawn up to C4_DESCRIPTION_MAX; the rest is in the note, said rather than lost.
  if (graph.style === 'c4') {
    const long = graph.nodes.filter(
      (n) =>
        typeof n.description === 'string' &&
        // A database draws no body: its whole description is its note, nothing shortened.
        n.c4Kind !== 'database' &&
        !(n.c4Kind === undefined && n.shape === 'cylinder') &&
        capLabel(n.description, C4_DESCRIPTION_MAX).cut,
    );
    if (long.length)
      notes.push(
        `${count(long.length, 'description')} over ${C4_DESCRIPTION_MAX} characters shortened on the card, the ` +
          `full text kept in the node's note: ${named(long.map((n) => n.id))}`,
      );
  }
  return notes;
}

// What to give instead of a Mermaid diagram type that is not read, by its opening word: each has a form this
// server draws well, and a refusal that only listed the four types read left the caller to guess it.
const MERMAID_INSTEAD: readonly (readonly [RegExp, string])[] = [
  [
    /^pie\b/i,
    'For a pie chart, give "elements" with one shape "pie-chart" and its "pieSlices" ([{ label, value }]).',
  ],
  [
    /^mindmap\b/i,
    'For a mind map, give "graph" with style "mindmap": the first node the centre, an edge from each parent to its child.',
  ],
  [
    /^gantt\b/i,
    'For a Gantt chart, start the tab from the "gantt" template (list_templates) and fill in its rows.',
  ],
  [
    /^classDiagram\b/i,
    'For classes, give "elements" with one shape "entity" a class (its members as "entityFields") and arrows between them, or an erDiagram.',
  ],
  [
    /^(timeline|journey)\b/i,
    'For a timeline, give "elements" with one shape "timeline-rail" and its "conceptRows" ([{ label, note }], note the date).',
  ],
  [
    /^(quadrantChart|xychart(-beta)?)\b/i,
    'For a chart, give "elements" with a shape "bar-chart", "line-chart" or "pie-chart" and its data.',
  ],
  [
    /^sankey(-beta)?\b/i,
    'For a Sankey diagram, give "elements" with one shape "sankey" and its "sankeyFlows" ([{ from, to, value }]).',
  ],
  [
    /^C4(Context|Container|Component|Dynamic|Deployment)\b/,
    'For a C4 diagram, give "graph" with style "c4" and a "c4Kind" on each node.',
  ],
];

/** The form to give instead of an unread Mermaid type, as a sentence; empty for one with no closer form. */
export function mermaidInstead(mermaid: string): string {
  // Front matter and comments come before the type's own word.
  const body = mermaid.replace(/^\s*---[\s\S]*?---/, '');
  const first = body.split('\n').find((line) => line.trim() && !line.trim().startsWith('%%'));
  const word = first?.trim() ?? '';
  return MERMAID_INSTEAD.find(([type]) => type.test(word))?.[1] ?? '';
}

const instead = (mermaid: string) => {
  const form = mermaidInstead(mermaid);
  return form ? ` ${form}` : '';
};

export function resolveGraphInput(args: { graph?: GraphInput; mermaid?: string }): {
  graph?: GraphInput;
  error?: string;
  // What the drawing could not keep, to say back (a Mermaid subgraph nested in another).
  notes?: string[];
} {
  if (args.graph) {
    // The MCP schema caps these too; this holds for every caller (graph-limits.ts).
    const tooLarge = graphTooLargeError(args.graph.nodes.length, args.graph.edges.length);
    const shape = tooLarge ?? graphShapeError(args.graph);
    if (shape) return { error: shape };
    const notes = graphInputNotes(args.graph);
    return { graph: args.graph, ...(notes.length ? { notes } : {}) };
  }
  if (args.mermaid === undefined) return {};
  const parsed = graphFromMermaid(args.mermaid);
  const said = parsed.ok ? [...(parsed.notes ?? []), ...graphInputNotes(parsed.graph)] : [];
  return parsed.ok
    ? { graph: parsed.graph, ...(said.length ? { notes: said } : {}) }
    : {
        error:
          parsed.error === MERMAID_UNSUPPORTED_ERROR
            ? `Could not read the Mermaid: ${MERMAID_AGENT_UNSUPPORTED_ERROR}${instead(args.mermaid)}`
            : `Could not read the Mermaid: ${parsed.error}`,
      };
}
