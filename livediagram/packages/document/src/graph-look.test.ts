import { describe, expect, it } from 'vitest';
import { layoutGraph, type GraphInput } from './graph-input';
import { labelBoxSize } from './graph-authoring';
import { drawnCrossings } from './graph-crossings';
import { routeLoops, segmentHitsBox, sideStepEdges, withTones, type Routes } from './graph-look';
import { applyRoutes } from './graph-look-routes';
import { edgeKey } from '@liveworkspace/element-model/auto-layout';
import type { ArrowElement, BoxedElement, Element } from './index';

// The graph look (docs/specs/015-api/mcp-server.md §4.7 "The graph look").

let n = 0;
const ids = () => `e${n++}`;
const lay = (g: GraphInput) => layoutGraph(g, { makeEdgeId: ids });
const box = (els: Element[], id: string) => els.find((e) => e.id === id) as BoxedElement;
const arrowTo = (els: Element[], from: string, to: string) =>
  els.find(
    (e): e is ArrowElement =>
      e.type === 'arrow' &&
      e.from.kind === 'pinned' &&
      e.from.elementId === from &&
      e.to.kind === 'pinned' &&
      e.to.elementId === to,
  )!;
const midY = (b: BoxedElement) => b.y + b.height / 2;
const midX = (b: BoxedElement) => b.x + b.width / 2;

const checkout: GraphInput = {
  nodes: [
    { id: 'cart', label: 'Cart', shape: 'stadium' },
    { id: 'signed', label: 'Signed in?', shape: 'diamond' },
    { id: 'signin', label: 'Sign in' },
    { id: 'pay', label: 'Payment' },
    { id: 'ok', label: 'Payment ok?', shape: 'diamond' },
    { id: 'done', label: 'Order placed', shape: 'stadium' },
    { id: 'err', label: 'Show error' },
  ],
  edges: [
    { from: 'cart', to: 'signed' },
    { from: 'signed', to: 'signin', label: 'no' },
    { from: 'signed', to: 'pay', label: 'yes' },
    { from: 'signin', to: 'pay' },
    { from: 'pay', to: 'ok' },
    { from: 'ok', to: 'done', label: 'yes' },
    { from: 'ok', to: 'err', label: 'no' },
    { from: 'err', to: 'pay' },
  ],
};

describe('template sizing', () => {
  it('never draws a palette square: steps are wide and short, decisions wider than tall', () => {
    const step = labelBoxSize('Pay', 'square', { textSize: 'md' });
    expect(step.width).toBeGreaterThanOrEqual(180);
    expect(step.height).toBeLessThan(step.width / 2);
    const decision = labelBoxSize('Ok?', 'diamond', { textSize: 'md' });
    expect(decision.width).toBeGreaterThan(decision.height);
    const circle = labelBoxSize('Learn', 'circle', { textSize: 'md' });
    expect(circle.width).toBe(circle.height);
  });

  it('measures a label written over several lines line by line, without the look too', () => {
    // Five short lines: as narrow as the widest, as tall as five lines (one long line would be wide and two tall).
    const five = labelBoxSize('Step one\nStep two\nStep three\nStep four\nStep five', 'square');
    expect(five.width).toBeLessThan(labelBoxSize('Step one Step two Step three', 'square').width);
    expect(five.height).toBeGreaterThan(labelBoxSize('Step one', 'square').height);
  });

  it('measures at a given font size, wider for a larger one', () => {
    const sm = labelBoxSize('Search service', 'square', { textSize: 'sm' });
    const lg = labelBoxSize('Search service', 'square', { textSize: 'md', fontPx: 32 });
    expect(lg.width).toBeGreaterThan(
      labelBoxSize('Search service', 'square', { textSize: 'md' }).width,
    );
    expect(lg.width).toBeGreaterThan(sm.width);
  });

  it('sets md text up to twelve nodes and sm beyond', () => {
    const textOf = (els: Element[]) =>
      (els.find((e) => e.type === 'shape') as { textSize?: string }).textSize;
    expect(textOf(lay(checkout))).toBe('md');
    const many: GraphInput = {
      nodes: Array.from({ length: 13 }, (_, i) => ({ id: `n${i}`, label: `Node ${i}` })),
      edges: Array.from({ length: 12 }, (_, i) => ({ from: `n${i}`, to: `n${i + 1}` })),
    };
    expect(textOf(lay(many))).toBe('sm');
  });
});

describe('side steps', () => {
  it('keeps the yes exit on the spine and lays the other beside its decision', () => {
    const flat = sideStepEdges(checkout.nodes, checkout.edges);
    expect([...flat].sort()).toEqual(['ok->err', 'signed->signin']);
    const els = lay(checkout);
    expect(midY(box(els, 'signin'))).toBeCloseTo(midY(box(els, 'signed')), 0);
    expect(midY(box(els, 'err'))).toBeCloseTo(midY(box(els, 'ok')), 0);
    expect(box(els, 'err').x).toBeGreaterThan(box(els, 'ok').x + box(els, 'ok').width);
  });

  it('never sides an exit whose target something else enters', () => {
    const g: GraphInput = {
      nodes: [{ id: 'd', shape: 'diamond' }, { id: 'a' }, { id: 'b' }, { id: 'c' }],
      edges: [
        { from: 'd', to: 'a', label: 'yes' },
        { from: 'd', to: 'b', label: 'no' },
        { from: 'c', to: 'b' },
      ],
    };
    expect(sideStepEdges(g.nodes, g.edges).size).toBe(0);
  });

  // A retry to the start: the start is entered only by the retry, yet it comes before the decision.
  it('never sides an exit back to a step before its decision, and draws it as a loop', () => {
    const g: GraphInput = {
      nodes: [
        { id: 'enter', label: 'Enter password' },
        { id: 'ok', shape: 'diamond' },
        { id: 'in' },
      ],
      edges: [
        { from: 'enter', to: 'ok' },
        { from: 'ok', to: 'enter', label: 'no' },
        { from: 'ok', to: 'in', label: 'yes' },
      ],
    };
    expect(sideStepEdges(g.nodes, g.edges).size).toBe(0);
    const back = arrowTo(lay(g), 'ok', 'enter');
    expect(back.arrowStyle).toBe('angled');
    expect(back.curvePoints?.length).toBeGreaterThan(0);
  });

  it('still sides an error step that then goes back to try again', () => {
    const g: GraphInput = {
      nodes: [
        { id: 'go', shape: 'stadium' },
        { id: 'try' },
        { id: 'ok', shape: 'diamond' },
        { id: 'err' },
        { id: 'done' },
      ],
      edges: [
        { from: 'go', to: 'try' },
        { from: 'try', to: 'ok' },
        { from: 'ok', to: 'err', label: 'no' },
        { from: 'err', to: 'try' },
        { from: 'ok', to: 'done', label: 'yes' },
      ],
    };
    expect([...sideStepEdges(g.nodes, g.edges)]).toEqual(['ok->err']);
  });
});

describe('the spine and loops', () => {
  it('runs the main path down one centre line', () => {
    const els = lay(checkout);
    const line = midX(box(els, 'cart'));
    for (const id of ['signed', 'pay', 'ok', 'done'])
      expect(midX(box(els, id))).toBeCloseTo(line, 0);
  });

  it('sends a loop round the outside as elbows that never cross a box', () => {
    const els = lay(checkout);
    const loop = arrowTo(els, 'err', 'pay');
    expect(loop.arrowStyle).toBe('angled');
    expect(loop.curvePoints?.length).toBeGreaterThan(0);
  });

  it('routes an edge that skips ranks down the spine round the outside too', () => {
    const g: GraphInput = {
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'd' },
        { from: 'a', to: 'd' },
      ],
      direction: 'down',
    };
    const skip = arrowTo(lay(g), 'a', 'd');
    expect(skip.curvePoints?.length).toBe(2);
    expect(skip.from.kind === 'pinned' && skip.from.anchor).toMatch(/^[ew]$/);
  });
});

describe('tones', () => {
  it('makes a flowchart start and end one strong look, decisions soft, a node tone overriding', () => {
    const els = withTones(
      lay(checkout),
      checkout.nodes.map((nd) => (nd.id === 'err' ? { ...nd, tone: 'muted' as const } : nd)),
      checkout.edges,
    );
    const preset = (id: string) => (box(els, id) as { colorPreset?: string }).colorPreset;
    expect(preset('cart')).toBe('bold');
    expect(preset('done')).toBe('bold');
    expect(preset('signed')).toBe('soft');
    expect(preset('err')).toBe('outline');
    expect(preset('pay')).toBeUndefined();
  });

  it('leaves a graph without flowchart notation untoned', () => {
    const els = lay({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] });
    expect(els.some((e) => 'colorPreset' in e && e.colorPreset)).toBe(false);
  });

  it('puts a node icon on its box', () => {
    const els = lay({
      nodes: [{ id: 'a', icon: 'database' }, { id: 'b' }],
      edges: [{ from: 'a', to: 'b' }],
    });
    expect((box(els, 'a') as { iconId?: string }).iconId).toBe('database');
  });
});

describe('title, subtitle and key', () => {
  it('sets a bold title and a muted caption above the drawing, left aligned', () => {
    const els = lay({ ...checkout, title: 'Online checkout', subtitle: 'From cart to order.' });
    const title = els.find(
      (e) => e.type === 'text' && e.label === 'Online checkout',
    ) as BoxedElement & {
      textBold?: boolean;
    };
    const caption = els.find(
      (e) => e.type === 'text' && e.label === 'From cart to order.',
    ) as BoxedElement;
    expect(title.textBold).toBe(true);
    expect(caption.y).toBeGreaterThan(title.y);
    expect(caption.y + caption.height).toBeLessThan(box(els, 'cart').y);
    expect(title.x).toBe(caption.x);
  });

  it('adds a key of the shape kinds used beside the drawing, one row each', () => {
    const els = lay({ ...checkout, key: true });
    const labels = els.filter((e) => e.type === 'text').map((e) => (e as { label?: string }).label);
    expect(labels).toEqual(expect.arrayContaining(['Start or end', 'Step', 'Decision']));
    expect(labels).not.toContain('Data store');
    // A frame titled Key holding its rows, so it moves as one.
    const key = els.find(
      (e) => e.type === 'shape' && e.shape === 'frame' && (e as { label?: string }).label === 'Key',
    ) as BoxedElement;
    expect(key).toBeDefined();
    const step = els.find(
      (e) => e.type === 'text' && (e as { label?: string }).label === 'Step',
    ) as BoxedElement;
    expect(step.x).toBeGreaterThanOrEqual(key.x);
    expect(step.y + step.height).toBeLessThanOrEqual(key.y + key.height);
  });
});

describe('one size per kind', () => {
  it('gives every box of a kind the size the largest needs, leaving other kinds their own', () => {
    const els = lay({
      nodes: [
        { id: 'a', label: 'Pay' },
        { id: 'b', label: 'Send the receipt and the order summary by email' },
        { id: 'c', label: 'Ok?', shape: 'diamond' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    });
    const [a, b, c] = ['a', 'b', 'c'].map((id) => box(els, id));
    expect([a!.width, a!.height]).toEqual([b!.width, b!.height]);
    expect(c!.width).not.toBe(a!.width);
  });
});

describe('a label over two lines', () => {
  it('is measured line by line: narrower than one line holding both, and taller', () => {
    const one = labelBoxSize('App tasks on ECS Fargate in two zones', 'square', { textSize: 'md' });
    const two = labelBoxSize('App tasks on ECS\nFargate in two zones', 'square', {
      textSize: 'md',
    });
    expect(two.width).toBeLessThan(one.width);
    expect(two.height).toBeGreaterThanOrEqual(one.height);
  });
});

describe('key samples', () => {
  const kinds = (tones: ('muted' | 'soft')[]): GraphInput => ({
    nodes: [
      ...tones.map((tone, i) => ({ id: `s${i}`, label: `S${i}`, shape: 'stadium' as const, tone })),
      { id: 'step', label: 'Step' },
    ],
    edges: tones.map((_, i) => ({ from: `s${i}`, to: 'step' })),
    key: true,
  });
  it('shows a kind in its ordinary look, and the muted exception in a row of its own', () => {
    const els = lay(kinds(['soft', 'soft', 'muted']));
    const keyed = els.filter(
      (e) => e.type === 'shape' && e.shape === 'stadium' && e.width < 100,
    ) as { colorPreset?: string }[];
    expect(keyed.map((k) => k.colorPreset)).toEqual(['soft', 'outline']);
    const labels = els.filter((e) => e.type === 'text').map((e) => (e as { label?: string }).label);
    expect(labels).toContain('Exception or optional');
    // Named like a shape, through the key object.
    const named = lay({ ...kinds(['soft', 'muted']), key: { muted: 'Error path' } });
    expect(
      named.some((e) => e.type === 'text' && (e as { label?: string }).label === 'Error path'),
    ).toBe(true);
  });

  it('shows the muted look when every one of the kind is muted', () => {
    const els = lay(kinds(['muted']));
    const keyed = els.filter(
      (e) => e.type === 'shape' && e.shape === 'stadium' && e.width < 100,
    ) as { colorPreset?: string }[];
    expect(keyed.map((k) => k.colorPreset)).toEqual(['outline']);
  });
});

describe('key meanings', () => {
  const system: GraphInput = {
    nodes: [
      { id: 'a', label: 'API' },
      { id: 'b', label: 'Bus', shape: 'hexagon' },
      { id: 'c', label: 'DB', shape: 'cylinder' },
    ],
    edges: [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'c' },
    ],
  };
  const texts = (els: Element[]) =>
    els.filter((e) => e.type === 'text').map((e) => (e as { label?: string }).label);
  it("names a system diagram's shapes plainly, not by flowchart meanings", () => {
    const labels = texts(lay({ ...system, key: true }));
    expect(labels).toEqual(expect.arrayContaining(['Component', 'Hub or bus', 'Data store']));
    expect(labels).not.toContain('Preparation');
  });
  it('takes meanings given by shape, the rest by default', () => {
    const labels = texts(lay({ ...system, key: { hexagon: 'Event bus' } }));
    expect(labels).toEqual(expect.arrayContaining(['Component', 'Event bus', 'Data store']));
  });
});

describe('lanes', () => {
  it('titles each lane a size up from its steps, the header strip as wide as the longest title needs', () => {
    const lanes = (label: string) =>
      lay({
        style: 'lanes',
        nodes: [
          { id: 'a', group: 'x' },
          { id: 'b', group: 'y' },
        ],
        edges: [{ from: 'a', to: 'b' }],
        groups: [
          { id: 'x', label: 'Ops' },
          { id: 'y', label },
        ],
      }).filter((e) => e.type === 'shape' && e.shape === 'lane') as (Element & {
        headerSize: number;
        textSize: string;
      })[];
    const short = lanes('QA');
    const long = lanes('Finance');
    const huge = lanes('A very long lane title that wraps');
    expect(short[0]!.textSize).toBe('md');
    expect(short[0]!.headerSize).toBe(120);
    expect(long[0]!.headerSize).toBeGreaterThan(120);
    expect(long[0]!.headerSize).toBeLessThan(176);
    expect(huge[0]!.headerSize).toBe(176);
  });

  it('draws each group as a lane, one under another, a lone hand-off dropping straight down, never two in a row', () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'a', label: 'Apply', group: 'cand' },
        { id: 'b', label: 'Screen', group: 'rec' },
        { id: 'c', label: 'Interview', group: 'hm' },
      ],
      groups: [
        { id: 'cand', label: 'Candidate' },
        { id: 'rec', label: 'Recruiter' },
        { id: 'hm', label: 'Hiring manager' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
      ],
    });
    const lanes = els.filter((e) => e.type === 'shape' && e.shape === 'lane') as BoxedElement[];
    expect(lanes.map((l) => (l as { label?: string }).label)).toEqual([
      'Candidate',
      'Recruiter',
      'Hiring manager',
    ]);
    expect(lanes[1]!.y).toBeGreaterThan(lanes[0]!.y + lanes[0]!.height);
    // Each hand-off is its step's only way out and the next step's only way in: a staircase. The first drops in its
    // column; never two drops in a row, so the next steps right and the flow still reads left to right.
    expect(midX(box(els, 'b'))).toBe(midX(box(els, 'a')));
    expect(midX(box(els, 'c'))).toBeGreaterThan(midX(box(els, 'b')));
    for (const [id, lane] of [
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ] as const) {
      const b = box(els, id);
      expect(b.y).toBeGreaterThanOrEqual(lanes[lane]!.y);
      expect(b.y + b.height).toBeLessThanOrEqual(lanes[lane]!.y + lanes[lane]!.height);
    }
  });

  it('steps right within a lane, and for a hand-off that is not a lone one', () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'a', label: 'Apply', group: 'cand' },
        { id: 'b', label: 'Screen', group: 'rec' },
        { id: 'c', label: 'Call', group: 'rec' },
        { id: 'd', label: 'Interview', group: 'hm' },
        { id: 'e', label: 'Offer', group: 'rec' },
      ],
      groups: [
        { id: 'cand', label: 'Candidate' },
        { id: 'rec', label: 'Recruiter' },
        { id: 'hm', label: 'Hiring manager' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'd' },
        { from: 'c', to: 'e' },
      ],
    });
    expect(midX(box(els, 'b'))).toBe(midX(box(els, 'a')));
    expect(box(els, 'c').x).toBeGreaterThan(box(els, 'b').x);
    // c has two ways out: neither hand-off keeps its column.
    expect(box(els, 'd').x).toBeGreaterThan(box(els, 'c').x);
  });

  it('gives a staircase hand-off its column back when another step of its lane shares it', () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'a', label: 'Apply', group: 'cand' },
        { id: 'x', label: 'Prepare', group: 'rec' },
        { id: 'y', label: 'Wait', group: 'rec' },
        { id: 'b', label: 'Screen', group: 'rec' },
      ],
      groups: [
        { id: 'cand', label: 'Candidate' },
        { id: 'rec', label: 'Recruiter' },
      ],
      edges: [
        { from: 'x', to: 'y' },
        { from: 'a', to: 'b' },
      ],
    });
    // b would share column 0 with x in its lane: it takes a column of its own.
    expect(box(els, 'b').x).toBeGreaterThan(box(els, 'x').x + box(els, 'x').width);
  });

  it('branches a decision: the level exit on its point, the others from its top or bottom', () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'start', label: 'Start', group: 'mid' },
        { id: 'd', label: 'Approve?', shape: 'diamond', group: 'mid' },
        { id: 'up', label: 'Escalate', group: 'top' },
        { id: 'on', label: 'Proceed', group: 'mid' },
        { id: 'down', label: 'Reject', group: 'low' },
      ],
      groups: [
        { id: 'top', label: 'Top' },
        { id: 'mid', label: 'Middle' },
        { id: 'low', label: 'Low' },
      ],
      edges: [
        { from: 'start', to: 'd' },
        { from: 'd', to: 'up', label: 'unsure' },
        { from: 'd', to: 'on', label: 'yes' },
        { from: 'd', to: 'down', label: 'no' },
      ],
    });
    const from = (to: string) => {
      const a = arrowTo(els, 'd', to);
      return a.from.kind === 'pinned' ? a.from.anchor : null;
    };
    expect(from('on')).toBe('e');
    expect(from('up')).toBe('n');
    expect(from('down')).toBe('s');
  });

  it('keeps an exit on the point when its side is taken or its step lies too near', () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'p', label: 'Phone', group: 'top' },
        { id: 'd', label: 'Pass?', shape: 'diamond', group: 'mid' },
        { id: 'r', label: 'Reject', group: 'top' },
        { id: 'o', label: 'Onsite', group: 'mid' },
      ],
      groups: [
        { id: 'top', label: 'Top' },
        { id: 'mid', label: 'Middle' },
      ],
      edges: [
        { from: 'p', to: 'd' },
        { from: 'd', to: 'r', label: 'no' },
        { from: 'd', to: 'o', label: 'yes' },
      ],
    });
    // The staircase from Phone arrives at the top: "no" stays on the point with "yes".
    const anchor = (to: string) => {
      const a = arrowTo(els, 'd', to);
      return a.from.kind === 'pinned' ? a.from.anchor : null;
    };
    expect(arrowTo(els, 'p', 'd').to).toMatchObject({ anchor: 'n' });
    expect(anchor('r')).not.toBe('n');
    expect(anchor('o')).not.toBe('s');
  });

  it("spreads a decision's stacked next steps so its exits branch from the top and the point", () => {
    const els = lay({
      style: 'lanes',
      nodes: [
        { id: 'offer', label: 'Make offer', group: 'rec' },
        { id: 'd', label: 'Accept offer?', shape: 'diamond', group: 'cand' },
        { id: 'yes', label: 'Accept', group: 'cand' },
        { id: 'no', label: 'Decline', group: 'cand' },
      ],
      groups: [
        { id: 'cand', label: 'Candidate' },
        { id: 'rec', label: 'Recruiter' },
      ],
      edges: [
        { from: 'offer', to: 'd' },
        { from: 'd', to: 'yes', label: 'yes' },
        { from: 'd', to: 'no', label: 'no' },
      ],
    });
    const [d, a, b] = ['d', 'yes', 'no'].map((id) => box(els, id));
    // Each next step clears the decision's points by more than the branch threshold.
    expect(midY(d!) - midY(a!)).toBeGreaterThan(d!.height / 2 + 24);
    expect(midY(b!) - midY(d!)).toBeGreaterThan(d!.height / 2 + 24);
    const anchors = ['yes', 'no'].map((to) => {
      const arr = arrowTo(els, 'd', to);
      return arr.from.kind === 'pinned' ? arr.from.anchor : null;
    });
    expect(new Set(anchors).size).toBe(2);
  });

  it('gives nodes outside every group an unnamed lane of their own', () => {
    const els = lay({
      style: 'lanes',
      nodes: [{ id: 'a', group: 'g' }, { id: 'b' }],
      groups: [{ id: 'g', label: 'G' }],
      edges: [{ from: 'a', to: 'b' }],
    });
    expect(els.filter((e) => e.type === 'shape' && e.shape === 'lane')).toHaveLength(2);
  });
});

describe('cycle', () => {
  it('puts the stops on a ring clockwise from the top, a lone node at the centre, edges curved on the arc', () => {
    const els = lay({
      style: 'cycle',
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }, { id: 'hub', label: 'Hub' }],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'd' },
        { from: 'd', to: 'a' },
      ],
    });
    const [a, b, hub] = [box(els, 'a'), box(els, 'b'), box(els, 'hub')];
    expect(midY(a)).toBeLessThan(midY(hub));
    expect(midX(b)).toBeGreaterThan(midX(hub));
    expect(midX(hub)).toBeCloseTo((midX(a) + midX(box(els, 'c'))) / 2, 0);
    expect((a as { shape?: string }).shape).toBe('circle');
    expect(arrowTo(els, 'a', 'b').arrowStyle).toBe('curved');
  });

  it('sizes a hub on its own: a longer centre label never grows the stops', () => {
    const ring = {
      style: 'cycle' as const,
      nodes: [
        { id: 'a', label: 'Plan' },
        { id: 'b', label: 'Do' },
        { id: 'c', label: 'Check' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'a' },
      ],
    };
    const bare = box(lay(ring), 'a');
    const hubbed = lay({
      ...ring,
      nodes: [...ring.nodes, { id: 'hub', label: 'Continuous improvement' }],
    });
    expect(box(hubbed, 'a').width).toBe(bare.width);
    expect(box(hubbed, 'hub').width).toBeGreaterThan(bare.width);
  });
});

describe('mindmap', () => {
  it('draws mind nodes: a bold round root, hued branches on both sides, connectors without heads', () => {
    const els = lay({
      style: 'mindmap',
      nodes: [
        { id: 'c', label: 'Launch' },
        { id: 'a', label: 'Marketing' },
        { id: 'b', label: 'Pricing' },
        { id: 'd', label: 'Logistics' },
        { id: 'a1', label: 'Instagram' },
      ],
      edges: [
        { from: 'c', to: 'a' },
        { from: 'c', to: 'b' },
        { from: 'c', to: 'd' },
        { from: 'a', to: 'a1' },
      ],
    });
    const node = (id: string) =>
      box(els, id) as BoxedElement & { shape?: string; mindParentId?: string };
    expect(node('c').shape).toBe('mind-node');
    expect((node('c') as { colorPreset?: string }).colorPreset).toBe('bold');
    expect(node('a1').mindParentId).toBe('a');
    const sides = ['a', 'b', 'd'].map((id) => Math.sign(midX(box(els, id)) - midX(box(els, 'c'))));
    expect(new Set(sides).size).toBe(2);
    const connector = arrowTo(els, 'c', 'a');
    expect(connector.arrowEnds).toBe('none');
    expect(connector.arrowStyle).toBe('curved');
  });
});

describe('cycle tangents', () => {
  it('leaves and enters each stop along the ring, so every arc bows out alike', () => {
    const els = lay({
      style: 'cycle',
      nodes: ['n', 'e', 's', 'w'].map((id) => ({ id, label: id })),
      edges: [
        { from: 'n', to: 'e' },
        { from: 'e', to: 's' },
        { from: 's', to: 'w' },
        { from: 'w', to: 'n' },
      ],
    });
    const ends = (from: string, to: string) => {
      const a = arrowTo(els, from, to);
      return [a.from, a.to].map((p) => (p.kind === 'pinned' ? p.anchor : null));
    };
    // Clockwise from the top: out of the top stop's right, into the right stop's top, and so on round.
    expect(ends('n', 'e')).toEqual(['e', 'n']);
    expect(ends('e', 's')).toEqual(['s', 'e']);
    expect(ends('s', 'w')).toEqual(['w', 's']);
    expect(ends('w', 'n')).toEqual(['n', 'w']);
  });
});

describe('mindmap sizes', () => {
  const map = (rootLabel: string) =>
    lay({
      style: 'mindmap',
      nodes: [
        { id: 'r', label: rootLabel },
        { id: 'b', label: 'Marketing' },
        { id: 'l1', label: 'Instagram brewing reels' },
        { id: 'l2', label: 'Founding-member waitlist for early subscribers who join' },
        { id: 'l3', label: 'PR' },
      ],
      edges: [
        { from: 'r', to: 'b' },
        { from: 'b', to: 'l1' },
        { from: 'b', to: 'l2' },
        { from: 'b', to: 'l3' },
      ],
    });

  it('gives every leaf of the map one height, across branches', () => {
    const els = lay({
      style: 'mindmap',
      nodes: [
        { id: 'r', label: 'Launch' },
        { id: 'b', label: 'Marketing' },
        { id: 'c', label: 'Pricing' },
        { id: 'l1', label: 'Founding-member waitlist for early subscribers who join' },
        { id: 'l2', label: 'PR' },
        { id: 'l3', label: 'Tiers' },
      ],
      edges: [
        { from: 'r', to: 'b' },
        { from: 'r', to: 'c' },
        { from: 'b', to: 'l1' },
        { from: 'b', to: 'l2' },
        { from: 'c', to: 'l3' },
      ],
    });
    const heights = new Set(['l1', 'l2', 'l3'].map((id) => box(els, id).height));
    expect(heights.size).toBe(1);
  });

  it('keeps a long root near the template size by stepping its text down', () => {
    const short = box(map('Launch'), 'r');
    expect(short.width).toBe(200);
    expect(short).toMatchObject({ textSize: 'lg' });
    const long = box(map('Coffee subscription product launch plan for the autumn'), 'r');
    expect(long).toMatchObject({ textSize: 'md' });
    expect(long.width).toBeLessThanOrEqual(320);
  });
});

describe('tree', () => {
  it("stacks a manager's leaf reports in a column under them, joined by a bus", () => {
    const els = lay({
      style: 'tree',
      nodes: [{ id: 'ceo' }, { id: 'cto' }, { id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'coo' }],
      edges: [
        { from: 'ceo', to: 'cto' },
        { from: 'ceo', to: 'coo' },
        { from: 'cto', to: 'a' },
        { from: 'cto', to: 'b' },
        { from: 'cto', to: 'c' },
      ],
    });
    const [a, b, c, cto] = ['a', 'b', 'c', 'cto'].map((id) => box(els, id));
    expect(a!.x).toBe(b!.x);
    expect(b!.y).toBeGreaterThan(a!.y);
    expect(c!.y).toBeGreaterThan(b!.y);
    expect(a!.x).toBeGreaterThan(cto!.x);
    const bus = arrowTo(els, 'cto', 'b');
    expect(bus.from.kind === 'pinned' && bus.from.anchor).toBe('ssw');
    expect(bus.to.kind === 'pinned' && bus.to.anchor).toBe('w');
  });

  it('runs left to right when asked right: no stack, each generation a column, lines leaving right', () => {
    const els = lay({
      style: 'tree',
      direction: 'right',
      nodes: [{ id: 'ceo' }, { id: 'cto' }, { id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'coo' }],
      edges: [
        { from: 'ceo', to: 'cto' },
        { from: 'ceo', to: 'coo' },
        { from: 'cto', to: 'a' },
        { from: 'cto', to: 'b' },
        { from: 'cto', to: 'c' },
      ],
    });
    const [ceo, cto, coo, a, b, c] = ['ceo', 'cto', 'coo', 'a', 'b', 'c'].map((id) => box(els, id));
    expect(cto!.x).toBeGreaterThan(ceo!.x + ceo!.width);
    expect(cto!.x).toBe(coo!.x);
    expect(a!.x).toBeGreaterThan(cto!.x + cto!.width);
    expect([b!.x, c!.x]).toEqual([a!.x, a!.x]);
    const line = arrowTo(els, 'cto', 'b');
    expect(line.from.kind === 'pinned' && line.from.anchor).toBe('e');
    expect(line.to.kind === 'pinned' && line.to.anchor).toBe('w');
  });

  it('draws its lines without heads, as the org-chart template does, unless an edge asks', () => {
    const els = lay({
      style: 'tree',
      nodes: [{ id: 'ceo' }, { id: 'cto' }, { id: 'coo' }],
      edges: [
        { from: 'ceo', to: 'cto' },
        { from: 'ceo', to: 'coo', ends: 'to' },
      ],
    });
    expect(arrowTo(els, 'ceo', 'cto').arrowEnds).toBe('none');
    expect(arrowTo(els, 'ceo', 'coo').arrowEnds).not.toBe('none');
  });

  it('keeps the heads of a flow', () => {
    const els = lay({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] });
    expect(arrowTo(els, 'a', 'b').arrowEnds).not.toBe('none');
  });
});

describe('person cards', () => {
  it('is wide enough for the name as drawn, bold at md, whatever the role', () => {
    const name = 'Alexandra Montgomery-Smith';
    const els = lay({
      style: 'tree',
      // Past twelve nodes the look is sm, but the name still draws at md.
      nodes: [
        { id: 'p', label: name, role: 'CTO' },
        ...Array.from({ length: 13 }, (_, i) => ({ id: `n${i}`, label: `Team ${i}` })),
      ],
      edges: Array.from({ length: 13 }, (_, i) => ({ from: 'p', to: `n${i}` })),
    });
    const needed = labelBoxSize(name, 'square', { textSize: 'md', fontPx: 23 }, true).width;
    expect(box(els, 'p').width).toBeGreaterThanOrEqual(needed);
  });

  it('draws a node with a role as the template person card: name bold over role, a person icon', () => {
    const els = lay({
      style: 'tree',
      nodes: [
        { id: 'ceo', label: 'Maya Chen', role: 'Chief Executive' },
        { id: 'cto', label: 'Ben Ortiz', role: 'CTO', icon: 'laptop' },
        { id: 'plain', label: 'Board' },
      ],
      edges: [
        { from: 'ceo', to: 'cto' },
        { from: 'ceo', to: 'plain' },
      ],
    });
    const ceo = box(els, 'ceo') as BoxedElement & {
      richText?: unknown;
      iconId?: string;
      label?: string;
    };
    expect(ceo.label).toBe('Maya Chen\nChief Executive');
    expect(ceo.richText).toEqual([
      { text: 'Maya Chen', bold: true, size: 'md' },
      { text: '\nChief Executive' },
    ]);
    expect(ceo.iconId).toBe('user');
    expect((box(els, 'cto') as { iconId?: string }).iconId).toBe('laptop');
    expect(box(els, 'plain')).not.toHaveProperty('richText');
  });
});

describe('storm', () => {
  it('lays an event-storming wall: a column per event, a lane per kind, notes whole, no arrows', () => {
    const policy = 'Whenever an order is placed, authorise the payment straight away';
    const els = lay({
      style: 'storm',
      nodes: [
        { id: 'cust', label: 'Customer', esKind: 'actor' },
        { id: 'place', label: 'Place order', esKind: 'command' },
        { id: 'placed', label: 'Order placed', esKind: 'domain-event' },
        { id: 'p1', label: policy, esKind: 'policy' },
        { id: 'auth', label: 'Authorise payment', esKind: 'command' },
        { id: 'authd', label: 'Payment authorised', esKind: 'domain-event' },
      ],
      edges: [
        { from: 'cust', to: 'place' },
        { from: 'place', to: 'placed' },
        { from: 'placed', to: 'p1' },
        { from: 'p1', to: 'auth' },
        { from: 'auth', to: 'authd' },
      ],
    });
    expect(els.some((e) => e.type === 'arrow')).toBe(false);
    const labels = els.filter((e) => e.type === 'text').map((e) => (e as { label?: string }).label);
    expect(labels).toEqual(
      expect.arrayContaining(['Actors', 'Commands', 'Domain events', 'Policies']),
    );
    const note = (id: string) => box(els, id) as BoxedElement & { esKind?: string; label?: string };
    expect(note('p1').label).toBe(policy);
    expect(note('placed').esKind).toBe('domain-event');
    // Columns: the first command with its event, the policy under the event it follows, the next command onward.
    expect(midX(note('place'))).toBeCloseTo(midX(note('placed')), 0);
    expect(midX(note('p1'))).toBeCloseTo(midX(note('placed')), 0);
    expect(midX(note('auth'))).toBeCloseTo(midX(note('authd')), 0);
    expect(midX(note('authd'))).toBeGreaterThan(midX(note('placed')));
    // Lanes: actor over command over event over policy.
    expect(midY(note('cust'))).toBeLessThan(midY(note('place')));
    expect(midY(note('place'))).toBeLessThan(midY(note('placed')));
    expect(midY(note('placed'))).toBeLessThan(midY(note('p1')));
  });

  it('makes a new tab an event-storming board', async () => {
    const { buildGraphTab } = await import('./tab-builders');
    const tab = buildGraphTab(
      't',
      'Wall',
      { style: 'storm', nodes: [{ id: 'a', label: 'Happened' }], edges: [] },
      undefined,
    );
    expect(tab.kind).toBe('event-storming');
    expect(tab.esLanesSettled).toBe(true);
  });
});

describe('frames as walls', () => {
  const box = (id: string, x: number, y: number, extra: object = {}): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 200,
    height: 60,
    ...extra,
  });

  it('routes a line between two nodes outside a group round it, though it touches no member', () => {
    // a over b, a group between them whose one member stands clear of the line: the straight line runs through the
    // frame's empty side.
    const frame = box('g', -60, 150, { shape: 'frame', width: 420, height: 160 });
    const member = box('m', 140, 200);
    const line = {
      id: 'x',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'a', anchor: 's' },
      to: { kind: 'pinned', elementId: 'b', anchor: 'n' },
      arrowStyle: 'angled',
    } as Element;
    const routes: Routes = new Map();
    routeLoops([box('a', 0, 0), frame, member, box('b', 0, 420), line], 'TB', new Set(), routes);
    const route = routes.get('x');
    expect(route).toBeDefined();
    if (route?.kind === 'path') {
      const f = frame as BoxedElement;
      for (const [p, q] of route.corners.slice(1).map((c, i) => [route.corners[i]!, c] as const))
        expect(segmentHitsBox(p, q, f)).toBe(false);
    }
  });
});

describe('frames are not walls between groups', () => {
  const box = (id: string, x: number, y: number, extra: object = {}): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 200,
    height: 60,
    ...extra,
  });
  const line = (id: string, from: string, to: string): Element => ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 's' },
    to: { kind: 'pinned', elementId: to, anchor: 'n' },
    arrowStyle: 'angled',
  });

  it('leaves a line between members of two groups straight through a third group it passes', () => {
    // a (group A) over b (group B), group G between them, its one member clear of the line.
    const els = [
      box('A', -20, -20, { shape: 'frame', width: 240, height: 100 }),
      box('a', 0, 0),
      box('G', -60, 150, { shape: 'frame', width: 420, height: 160 }),
      box('m', 140, 200),
      box('B', -20, 400, { shape: 'frame', width: 240, height: 100 }),
      box('b', 0, 420),
      line('x', 'a', 'b'),
    ];
    const routes: Routes = new Map();
    routeLoops(els, 'TB', new Set(), routes);
    // Not a loop at all: it keeps its straight line down through G's border.
    expect(routes.has('x')).toBe(false);
  });

  it('still routes round a group a line from an ungrouped node would cross', () => {
    const els = [
      box('a', 0, 0),
      box('G', -60, 150, { shape: 'frame', width: 420, height: 160 }),
      box('m', 140, 200),
      box('B', -20, 400, { shape: 'frame', width: 240, height: 100 }),
      box('b', 0, 420),
      line('x', 'a', 'b'),
    ];
    const routes: Routes = new Map();
    routeLoops(els, 'TB', new Set(), routes);
    expect(routes.has('x')).toBe(true);
  });
});

describe('routing loops twice', () => {
  it('routes a loop again once every other is drawn, round a line it was routed across', () => {
    // L2 (shorter) is routed first, before L0 exists, and takes the way L0 then has to cross; routed again, it goes
    // round. Found by a search over small random layouts.
    const b = (id: string, x: number, y: number): Element => ({
      id,
      type: 'shape',
      shape: 'square',
      x,
      y,
      width: 200,
      height: 60,
    });
    const a = (id: string, from: string, to: string, fa: string, ta: string): Element =>
      ({
        id,
        type: 'arrow',
        from: { kind: 'pinned', elementId: from, anchor: fa },
        to: { kind: 'pinned', elementId: to, anchor: ta },
        arrowStyle: 'angled',
      }) as Element;
    const els = [
      b('n0', 0, 0),
      b('n1', 600, 80),
      b('n2', 600, 150),
      b('n3', 300, 230),
      b('n4', 300, 300),
      a('f0', 'n0', 'n1', 's', 'n'),
      a('f1', 'n1', 'n2', 's', 'n'),
      a('f2', 'n2', 'n3', 's', 'n'),
      a('f3', 'n3', 'n4', 's', 'n'),
      a('L0', 'n0', 'n4', 'e', 'e'),
      a('L2', 'n4', 'n1', 'e', 'e'),
    ];
    const routes: Routes = new Map();
    const next = routeLoops(els, 'TB', new Set(), routes);
    expect(drawnCrossings(applyRoutes(next, routes))).toBe(0);
  });
});

describe('routing against lines already routed', () => {
  it('prices sharing against a routed line where it is drawn, not the elbow it still carries', () => {
    const box = (id: string, y: number): Element => ({
      id,
      type: 'shape',
      shape: 'square',
      x: 0,
      y,
      width: 200,
      height: 60,
    });
    const arrow = (id: string, from: string, to: string): Element => ({
      id,
      type: 'arrow',
      from: { kind: 'pinned', elementId: from, anchor: 'e' },
      to: { kind: 'pinned', elementId: to, anchor: 'e' },
      arrowStyle: 'angled',
    });
    // R was routed by an earlier pass (a rejoin) down a track at x 218, right where the loop L would go round m.
    const routes: Routes = new Map([['R', { kind: 'track', axis: 'TB', at: 218 }]]);
    routeLoops(
      [box('a', 0), box('m', 150), box('b', 300), arrow('L', 'b', 'a'), arrow('R', 'a', 'b')],
      'TB',
      new Set(),
      routes,
    );
    const loop = routes.get('L');
    expect(loop?.kind).toBe('path');
    if (loop?.kind === 'path') for (const c of loop.corners) expect(c.x).not.toBe(218);
  });
});

describe('side steps a fold parted', () => {
  const sq = (id: string, x: number, y: number): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 200,
    height: 60,
  });
  // A side step drawn straight down through a box now standing between it and its decision.
  const els = (): Element[] => [
    sq('d', 0, 0),
    sq('m', 0, 200),
    sq('s', 0, 400),
    {
      id: 'x',
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'd', anchor: 's' },
      to: { kind: 'pinned', elementId: 's', anchor: 'n' },
      arrowStyle: 'angled',
    },
  ];

  it('goes round the box it now crosses when it is level only while clear, and is left alone otherwise', () => {
    const flat = new Set([edgeKey('d', 's')]);
    const left: Routes = new Map();
    routeLoops(els(), 'TB', flat, left);
    expect(left.has('x')).toBe(false);
    const routed: Routes = new Map();
    routeLoops(els(), 'TB', flat, routed, undefined, flat);
    expect(routed.has('x')).toBe(true);
  });
});
