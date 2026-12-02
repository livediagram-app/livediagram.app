import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGraphTab,
  graphOverviewNote,
  graphTurnedTo,
  graphTurnNote,
  isBoxed,
  layoutGraph,
  resolveGraphInput,
  type BoxedElement,
  type GraphInput,
} from '@livediagram/document';
import { lintGraph } from '../lint';
import { routeMeasures } from './route-measures';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen" and "Systems sit in tiers": each fixture in
// screen-fit/ laid out through the MCP graph path and measured as the lint measures it. The zoom is the editor's
// opening fit at 1440 by 900: 1320 by 780 inside its padding, kept clear of the Map at the bottom left, so beside it
// (1092 by 780) or above it (1320 by 560), whichever is larger, capped at 100%.
//
// Before the wrap (main, 2026-12-02): cicd-pipeline 2601x369 at 51%, make-tea 376x2162 at 31%, matching-service
// 3238x497 at 41%, order-states 728x1802 at 38%, onboarding-lanes 3424x711 at 39%. The system fixtures then:
// food-delivery 8 crossings at 48%, ride-sharing 24 at 42% (routes looping round group frames as if they were walls).
// With tiers drawn through frames and the router pricing crossings (2026-12-02): food-delivery 3 at 59%, ride-sharing
// 5 at 46%; the targets below leave them a little room.
//
// Real runs (the *-run fixtures and grouped-pipeline, from the MCP quality runs, measured at the editor's fit), before
// and after groups fold whole, wide service rows wrap to two, the key takes a free spot and crossing elbows go round
// (2026-12-02): grouped-pipeline 3015x528 at 44% to 1092x1283 at 61%, 1 crossing to 0; food-delivery-run 15 crossings
// at 44% to 11 at 51%; ride-sharing-run 6 at 46% to 3 at 54%; login-run 3 to 0; onboarding-run 4 to 3 at 55%.
// Then a group's tiers in rows of its own, queues in a band, outside systems beside their one user and the choice
// weighed for legibility (2026-12-02): food-delivery 2 crossings at 63%, the rest as they were.

const DIR = join(__dirname, 'screen-fit');
// A test laying out run 19, b17, food delivery, ride sharing or b16 can take seconds on a busy CI runner; its speed is
// guarded by the CPU budget tests, not here.
const HEAVY = 30_000;
const measure = (name: string) => {
  const input = JSON.parse(readFileSync(join(DIR, `${name}.json`), 'utf8')) as {
    graph?: GraphInput;
    mermaid?: string;
  };
  const graph = resolveGraphInput(input).graph!;
  const m = routeMeasures(buildGraphTab('t', 'T', graph, undefined));
  const [w, h] = m.extent.split('×').map(Number) as [number, number];
  return {
    aspect: w / h,
    zoom: Math.min(1, Math.max(Math.min(1092 / w, 780 / h), Math.min(1320 / w, 560 / h))),
    crossings: m.crossings,
  };
};

const laid = (name: string) => {
  const input = JSON.parse(readFileSync(join(DIR, `${name}.json`), 'utf8')) as {
    graph: GraphInput;
  };
  return layoutGraph(resolveGraphInput(input).graph!).filter(isBoxed);
};
const box = (els: readonly BoxedElement[], id: string) => els.find((e) => e.id === id)!;
const bottom = (b: BoxedElement) => b.y + b.height;
const midX = (b: BoxedElement) => b.x + b.width / 2;

describe('screen fit', () => {
  it('has a fixture for every case below', () => {
    expect(
      readdirSync(DIR)
        .filter((f) => f.endsWith('.json'))
        .sort(),
    ).toEqual(
      [
        'aws-r7-run',
        'aws-run',
        'aws-vpc-run',
        'c4-containers-r7-run',
        'c4-containers-run',
        'cicd-pipeline',
        'claim-lanes-run',
        'cluster-r7-run',
        'decision-tree-run',
        'food-delivery-flat',
        'food-delivery-run',
        'food-delivery',
        'game-backend-run',
        'grouped-pipeline',
        'home-network-run',
        'login-back-run',
        'login-loop-run',
        'login-run',
        'make-tea',
        'matching-run',
        'matching-service',
        'matching-tab-run',
        'onboarding-lanes',
        'onboarding-r7-run',
        'onboarding-run',
        'online-shop',
        'order-states',
        'ride-down-run',
        'ride-lifecycle-run',
        'ride-overview-r5-run',
        'ride-overview-r7-run',
        'ride-overview-run',
        'ride-sharing-run',
        'ride-sharing',
        'ride-states-run',
        'swimlane-run',
      ].map((f) => `${f}.json`),
    );
  });

  it.each(['cicd-pipeline', 'make-tea', 'matching-service', 'order-states'])(
    'wraps %s to a landscape screen at 55% or more',
    (name) => {
      const { aspect, zoom, crossings } = measure(name);
      expect(zoom).toBeGreaterThanOrEqual(0.55);
      expect(aspect).toBeGreaterThanOrEqual(1);
      expect(aspect).toBeLessThanOrEqual(2.2);
      expect(crossings).toBeLessThanOrEqual(2);
    },
  );

  it('folds a long run of lanes into bands, fitting larger than one band did', () => {
    const { zoom, crossings } = measure('onboarding-lanes');
    expect(zoom).toBeGreaterThan(0.45);
    expect(crossings).toBe(0);
  });

  // Run 15 (2026-12-02): every band repeated every lane, IT empty in the second, 51%; each band now keeps only the lanes
  // with a step in it, 63% (onboarding-lanes 54% to 57%).
  it('folds lanes into bands that keep only the lanes with a step in them', () => {
    const { zoom } = measure('swimlane-run');
    expect(zoom).toBeGreaterThanOrEqual(0.55);
    const els = laid('swimlane-run');
    const lanes = els.filter((e) => e.type === 'shape' && e.shape === 'lane');
    const steps = els.filter((e) => !lanes.includes(e));
    expect(lanes.length).toBeGreaterThan(4);
    for (const lane of lanes)
      expect(
        steps.some((s) => s.y + s.height / 2 > lane.y && s.y + s.height / 2 < bottom(lane)),
      ).toBe(true);
  });

  // Run 19's second tab (2026-12-02): the Matching Service chain folded inside its frame, but each column re-sorted
  // by outside neighbours, so the steps zig-zagged and 9 lines crossed at 73%. The fold now reads left to right, then
  // the next row, the outside systems in their members' order: none cross, still 73%.
  it('folds a chain inside its group in reading order, its outside systems beside their members', () => {
    const { zoom, crossings } = measure('matching-tab-run');
    expect(zoom).toBeGreaterThanOrEqual(0.73);
    expect(crossings).toBeLessThanOrEqual(2);
    const els = laid('matching-tab-run');
    const chain = ['req', 'cand', 'filter', 'score', 'dispatch', 'offer', 'timeout', 'assign'].map(
      (id) => box(els, id),
    );
    for (let i = 1; i < chain.length; i++) {
      const [a, b] = [chain[i - 1]!, chain[i]!];
      // The next step along the same row, or the first of the next row down.
      if (i % 2) expect(b.x).toBeGreaterThan(a.x + a.width);
      else expect(b.y).toBeGreaterThan(bottom(a));
    }
    const outside = ['geo', 'pricing', 'maps', 'notif', 'redis', 'kafka'].map(
      (id) => box(els, id).y,
    );
    expect(outside).toEqual([...outside].sort((a, b) => a - b));
  });

  // Test set B, run b07 (2026-12-02): one band 2679 wide at 49%, the Assessor lane empty for two thirds of it. Its
  // bands, empty lanes left out, are now judged by the fit they really reach: two bands at 58%, the returns turning
  // clear of the lanes' titles.
  it('folds a claim process into bands with no empty lane, the returns clear of the titles', () => {
    const { zoom, crossings } = measure('claim-lanes-run');
    expect(zoom).toBeGreaterThanOrEqual(0.55);
    expect(crossings).toBeLessThanOrEqual(1);
    const els = laid('claim-lanes-run');
    const lanes = els.filter((e) => e.type === 'shape' && e.shape === 'lane');
    const top = Math.min(...lanes.map((l) => l.y));
    const steps = els.filter((e) => !lanes.includes(e) && e.y >= top);
    expect(lanes.length).toBeGreaterThan(3);
    for (const lane of lanes)
      expect(
        steps.some((s) => s.y + s.height / 2 > lane.y && s.y + s.height / 2 < bottom(lane)),
      ).toBe(true);
    // Every step clear of the title strip by a return's turn (24) and its clearance (16).
    const strip = Math.max(
      ...lanes.map((l) => l.x + ((l as { headerSize?: number }).headerSize ?? 0)),
    );
    for (const s of steps) expect(s.x).toBeGreaterThanOrEqual(strip + 40);
  });

  // Run b05: the services row split in two, the guest zone's frame overlapped the home network's (and the tidy step
  // then fell back to straight lines with their labels piled on the group's edge). Tiers whose frames overlap are now
  // never kept: no overlap, no crossings.
  it('never lets two group frames overlap in tiers', () => {
    const els = laid('home-network-run');
    const [main, guest] = [box(els, 'main'), box(els, 'gz')];
    const apart =
      main.x + main.width <= guest.x ||
      guest.x + guest.width <= main.x ||
      main.y + main.height <= guest.y ||
      guest.y + guest.height <= main.y;
    expect(apart).toBe(true);
    expect(measure('home-network-run').crossings).toBe(0);
  });

  it('lays a small system out in tiers with no crossing lines', () => {
    const { zoom, crossings } = measure('online-shop');
    expect(crossings).toBe(0);
    expect(zoom).toBeGreaterThanOrEqual(0.55);
  });

  // Run 13's fixes (2026-12-02): a line with both ends across the flow bends square instead of drawing a diagonal that
  // crossed nothing, and a labelled line's gap opens to its plate. food-delivery's 2-crossing tiers then crossed 3
  // and lost to the 0-crossing ones: 2 crossings at 63% to 0 at 55%.
  it.each([
    ['food-delivery', 0, 0.54],
    ['ride-sharing', 10, 0.45],
  ] as const)(
    'draws %s with at most %i crossings, opening at %d or more',
    (name, cap, least) => {
      const { zoom, crossings } = measure(name);
      expect(crossings).toBeLessThanOrEqual(cap);
      expect(zoom).toBeGreaterThanOrEqual(least);
    },
    HEAVY,
  );

  it('stands a VPC as a block, its public subnet over its private one', () => {
    const els = laid('aws-run');
    expect(bottom(box(els, 'pub'))).toBeLessThan(box(els, 'priv').y);
  });

  it(
    'draws a flat system with each database under its service and the topics in a band between services',
    () => {
      const els = laid('food-delivery-flat');
      for (const s of ['user', 'rest', 'menu', 'order', 'pay', 'disp', 'loc', 'notif']) {
        expect(midX(box(els, `${s}db`))).toBeCloseTo(midX(box(els, s)));
        expect(box(els, `${s}db`).y).toBeGreaterThan(bottom(box(els, s)));
      }
      const services = ['user', 'rest', 'menu', 'order', 'pay', 'disp', 'loc', 'notif'].map(
        (s) => box(els, s).y,
      );
      for (const t of ['t_order', 't_pay', 't_rest', 't_disp', 't_loc']) {
        expect(box(els, t).y).toBeGreaterThan(Math.min(...services));
        expect(box(els, t).y).toBeLessThan(Math.max(...services));
      }
    },
    HEAVY,
  );

  it('stacks a chain of groups into rows, each group whole, opening at 60% or more', () => {
    const { zoom, aspect, crossings } = measure('grouped-pipeline');
    expect(zoom).toBeGreaterThanOrEqual(0.6);
    expect(aspect).toBeLessThan(1.5);
    expect(crossings).toBe(0);
  });

  it.each([
    ['food-delivery-run', 12, 0.5],
    // Its gaps opened for "ETAs" and "training", a 0-crossing tiers option drew and won: 3 crossings at 54% to 0 at 46%.
    ['ride-sharing-run', 0, 0.45],
    ['onboarding-run', 3, 0.5],
    ['login-run', 0, 0.45],
    // The groups Inputs, Matching Service and Outputs stacked into rows, the long Matching chain folded inside its
    // frame: 34% to 61%.
    ['matching-run', 4, 0.6],
    // A nested VPC as a block, its public subnet over its private one: 57% to 72%. A flat food delivery (no groups,
    // shapes alone) in tiers, its topics a band between two rows of services: 1 crossing at 47% to 2 at 61%.
    ['aws-run', 1, 0.7],
    // Test set B (2026-12-02): b12's game backend, asked across, crossed 3 lines at 62%; drawn down instead (it crosses
    // clearly fewer: graph-turn.ts), 0 at 58%. b16's ride states crossed 4 at 52%; with Cancelled on the outer row
    // below its five states (graph-sink.ts), 3 at 52%.
    ['game-backend-run', 0, 0.55],
    ['ride-states-run', 3, 0.5],
    ['food-delivery-flat', 6, 0.55],
    // Round 5 (2026-12-02). b16's ride states drawn down as one column of 15 at 42%: every gap it could fold at is
    // crossed by four lines or more, so it folds only as drawn (graph-fold-guard.ts), its crossings clear of every box
    // and label, lines sharing a trunk crossing once (3; the lint counts 5), at 67%. Run 02's login flow, its
    // "Attempts reached 5?" pulled across the rank and looping over the top: a side step now travels with the node
    // that sends it out (element-model auto-layout.ts), 0 at 50%. Run 13's AWS VPC held at 1 crossing and 59%.
    ['ride-down-run', 5, 0.65],
    // Round 6 (2026-12-03). Run 12's decision chain of six diamonds, one column at 43%: folded into two (graph-wrap.ts
    // WRAP_GAIN 8%), 0 crossings at 49%. Held as they were: run 02's login with its retry round the outside (no near
    // way crosses fewer than two lines), 0 at 50%; run 19's overview, 8 at 41%; b17's C4 containers, 4 at 41%.
    ['decision-tree-run', 0, 0.48],
    ['login-back-run', 0, 0.49],
    ['ride-overview-r5-run', 8, 0.4],
    ['c4-containers-run', 4, 0.4],
    // Test set B rerun (2026-12-03): b16's ride lifecycle asked across, one row of 16 states at 35%, held whole. Every
    // fold of it crosses six lines or more (Cancelled takes lines from six states, so each break cuts them; the best,
    // after Payment failed, 6 at 52%), and Cancelled placed outside the folds by its inputs crossed 10 at 60%.
    ['ride-lifecycle-run', 1, 0.34],
    // Round 7 (2026-12-03), the framed overviews, held as they open: run 19's system overview 4 crossings at 45%, b17's
    // containers 6 at 37%, b18's cluster 2 at 45%, run 13's AWS 1 at 50%, run 15's lanes 2 at 56%. Run 19's tiers
    // have an arrangement opening at 54% (its eight services two rows of four), but drawn it crosses 10 lines, most
    // inside the services frame between its two rows; ports on the frame edges would not reach those.
    ['ride-overview-r7-run', 4, 0.44],
    ['c4-containers-r7-run', 6, 0.36],
    ['cluster-r7-run', 2, 0.44],
    ['aws-r7-run', 1, 0.49],
    ['onboarding-r7-run', 2, 0.55],
    ['login-loop-run', 0, 0.49],
    ['aws-vpc-run', 1, 0.58],
  ] as const)(
    'draws the real run %s with at most %i crossings, opening at %d or more',
    (name, cap, least) => {
      const { zoom, crossings } = measure(name);
      expect(crossings).toBeLessThanOrEqual(cap);
      expect(zoom).toBeGreaterThanOrEqual(least);
    },
    HEAVY,
  );

  it('draws b12’s game backend down, not across as asked, says so, and lints the flow it runs in', () => {
    const graph = resolveGraphInput(
      JSON.parse(readFileSync(join(DIR, 'game-backend-run.json'), 'utf8')) as { graph: GraphInput },
    ).graph!;
    const { report } = lintGraph(graph, { log: () => {} });
    expect(graph.direction).toBe('right');
    expect(graphTurnedTo(graph)).toBe('down');
    expect(report.measures.crossings).toBe(0);
    expect(graphTurnNote(graph)).toBe(
      'drawn down, not right as asked: right crossed 3 lines, down crosses 0.',
    );
    // Asked to keep it, as the untangle and --compare judge each direction.
    const kept = lintGraph(graph, { log: () => {}, keepDirection: true }).report;
    expect(kept.measures.crossings).toBe(3);
    expect(graphTurnedTo(graph)).toBeUndefined();
  });

  it(
    'keeps run 19’s ML frame apart from its Core Services frame, not under it',
    () => {
      // Run 19's ride-sharing overview split its seven Core Services over two rows with ML in the second, ML's frame
      // inside Core Services' and lines threading through both (11 crossings at 53%); ML now takes a row of its own
      // (graph-tiers-order.ts): 10 crossings at 49%, 11 once lines bend square (run 13's fix).
      const frames = laid('ride-overview-run').filter(
        (b) => b.type === 'shape' && b.shape === 'frame',
      );
      const overlap = (a: BoxedElement, b: BoxedElement) =>
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(frames).toHaveLength(8); // the seven groups and the key
      for (const [i, a] of frames.entries())
        for (const b of frames.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      const { zoom, crossings } = measure('ride-overview-run');
      expect(crossings).toBeLessThanOrEqual(11);
      expect(zoom).toBeGreaterThanOrEqual(0.48);
    },
    HEAVY,
  );

  it('draws run 12’s two lines from one decision to the next apart, not doubled', () => {
    const graph = resolveGraphInput(
      JSON.parse(readFileSync(join(DIR, 'decision-tree-run.json'), 'utf8')) as {
        graph: GraphInput;
      },
    ).graph!;
    const sides = layoutGraph(graph).flatMap((el) =>
      el.type === 'arrow' &&
      el.from.kind === 'pinned' &&
      el.from.elementId === 'q2' &&
      el.to.kind === 'pinned' &&
      el.to.elementId === 'q3'
        ? [el.from.anchor]
        : [],
    );
    expect(sides).toHaveLength(2);
    expect(new Set(sides).size).toBe(2);
  });
});

// docs/specs/015-api/mcp-server.md §4.7 "A dense overview says to split it": the two runs that opened small and tangled
// (run 19's overview, run b17's containers) are told to split into linked tabs; a clean run is told nothing.
describe('a dense overview says to split it', () => {
  const note = (name: string) => {
    const input = JSON.parse(readFileSync(join(DIR, `${name}.json`), 'utf8')) as {
      graph: GraphInput;
    };
    const graph = resolveGraphInput(input).graph!;
    return graphOverviewNote(graph, buildGraphTab('t', 'T', graph, undefined).elements);
  };

  it.each([
    ['ride-overview-r5-run', 'opens at 41% with 8 crossing lines', 'its groups'],
    ['c4-containers-run', 'opens at 41% with 4 crossing lines', 'its main parts'],
  ])(
    '%s gets the hint',
    (name, opens, parts) => {
      const said = note(name)!;
      expect(said.startsWith(`${opens}. A system this dense reads better split`)).toBe(true);
      expect(said).toContain(`an overview tab of ${parts} as single boxes`);
      expect(said).toContain('"link":{"kind":"tab","tabId":"<tab>"}');
    },
    HEAVY,
  );

  it.each(['login-run', 'make-tea', 'food-delivery-flat', 'ride-sharing-run'])(
    '%s gets none',
    (name) => {
      expect(note(name)).toBeNull();
    },
    HEAVY,
  );
});
