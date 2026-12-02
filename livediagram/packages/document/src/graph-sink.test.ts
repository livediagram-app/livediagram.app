import { describe, expect, it } from 'vitest';
import { drawnCrossings } from './graph-crossings';
import { layoutGraph, type GraphInput } from './graph-input';
import { endStatesOf, onOuterRow } from './graph-sink';
import { isBoxed, type Element } from './index';

// A many-input end state on the outer row (docs/specs/015-api/mcp-server.md §4.7 "A many-input end state sits on the
// outer row").

const edges = (lines: string) =>
  lines.split(' ').map((pair) => {
    const [from, to] = pair.split('>');
    return { from: from!, to: to! };
  });
const machine = (ids: string[], lines: string, direction?: 'right'): GraphInput => ({
  ...(direction ? { direction } : {}),
  nodes: ids.map((id) =>
    id === 'end' ? { id, label: '', shape: 'final-state' } : { id, label: `State ${id}` },
  ),
  edges: edges(lines),
});
const box = (els: readonly Element[], id: string) => els.filter(isBoxed).find((e) => e.id === id)!;
// Whether a state sits among the others rather than a row's gap below them all.
const offOuterRow = (els: readonly Element[], id: string) => {
  const others = els.filter(isBoxed).filter((e) => e.id !== id && e.id !== 'end');
  return box(els, id).y < Math.max(...others.map((e) => e.y + e.height)) + 48;
};

// The ride-hailing state machine a test run drew (diagram-lint screen-fit/ride-states-run): five states lead into
// Cancelled, which leads only to the end.
const RIDE: GraphInput = {
  title: 'Ride-hailing: ride state machine',
  subtitle: 'From requested to completed or cancelled, with no-shows, payment failure and disputes',
  style: 'flow',
  direction: 'right',
  nodes: [
    { id: 'start', shape: 'circle' },
    { id: 'requested', label: 'Requested' },
    { id: 'matching', label: 'Matching driver' },
    { id: 'nodrivers', label: 'No drivers found', tone: 'muted' },
    { id: 'accepted', label: 'Driver accepted / en route' },
    { id: 'arrived', label: 'Driver arrived' },
    { id: 'rnoshow', label: 'Rider no-show', tone: 'muted' },
    { id: 'dnoshow', label: 'Driver no-show', tone: 'muted' },
    { id: 'inprogress', label: 'In progress' },
    { id: 'dropoff', label: 'Arrived at destination' },
    { id: 'payment', label: 'Payment processing' },
    { id: 'payfailed', label: 'Payment failed', tone: 'muted' },
    { id: 'completed', label: 'Completed', tone: 'strong' },
    { id: 'disputed', label: 'Disputed', tone: 'muted' },
    { id: 'resolved', label: 'Dispute resolved' },
    { id: 'cancelled', label: 'Cancelled', tone: 'strong' },
    { id: 'end', shape: 'final-state' },
  ],
  edges: [
    { from: 'start', to: 'requested' },
    { from: 'requested', to: 'matching', label: 'submitted' },
    { from: 'requested', to: 'cancelled', label: 'rider cancels', line: 'dashed' },
    { from: 'matching', to: 'accepted', label: 'driver accepts' },
    { from: 'matching', to: 'nodrivers', label: 'timeout' },
    { from: 'nodrivers', to: 'cancelled', label: 'auto-cancel' },
    { from: 'accepted', to: 'arrived', label: 'at pickup' },
    { from: 'accepted', to: 'cancelled', label: 'rider cancels (fee may apply)', line: 'dashed' },
    { from: 'accepted', to: 'dnoshow', label: 'unresponsive / ETA exceeded' },
    { from: 'dnoshow', to: 'matching', label: 're-match' },
    { from: 'dnoshow', to: 'cancelled', label: 'rider declines re-match' },
    { from: 'arrived', to: 'inprogress', label: 'rider boards' },
    { from: 'arrived', to: 'rnoshow', label: 'wait expires' },
    { from: 'rnoshow', to: 'cancelled', label: 'cancel + no-show fee' },
    { from: 'inprogress', to: 'dropoff', label: 'reaches destination' },
    { from: 'dropoff', to: 'payment', label: 'trip ends' },
    { from: 'payment', to: 'completed', label: 'charge succeeds' },
    { from: 'payment', to: 'payfailed', label: 'declined' },
    { from: 'payfailed', to: 'payment', label: 'retry / new method' },
    { from: 'payfailed', to: 'completed', label: 'debt flagged, ride closed' },
    { from: 'completed', to: 'disputed', label: 'dispute raised' },
    { from: 'disputed', to: 'resolved', label: 'review done' },
    { from: 'resolved', to: 'completed', label: 'fare confirmed / adjusted' },
    { from: 'completed', to: 'end' },
    { from: 'cancelled', to: 'end' },
  ],
};

describe('end states of a state machine', () => {
  it('finds a state three or more lead into that leads on only to an end', () => {
    expect(endStatesOf(machine(['a', 'b', 'c', 'x', 'end'], 'a>x b>x c>x x>end x>x'))).toEqual([
      'x',
    ]);
  });

  it('passes over a state with fewer inputs, one leading on to a state, and a dead end', () => {
    expect(endStatesOf(machine(['a', 'b', 'x', 'end'], 'a>x b>x x>end'))).toEqual([]);
    expect(endStatesOf(machine(['a', 'b', 'c', 'x', 'y'], 'a>x b>x c>x x>y y>a'))).toEqual([]);
    expect(endStatesOf(machine(['a', 'b', 'c', 'x'], 'a>x b>x c>x'))).toEqual([]);
  });

  it('moves an end state past every other box across the flow, keeping its place along it', () => {
    const els = [
      { id: 'a', type: 'shape', shape: 'rectangle', x: 0, y: 0, width: 100, height: 40 },
      { id: 'b', type: 'shape', shape: 'rectangle', x: 200, y: 120, width: 100, height: 60 },
      { id: 'x', type: 'shape', shape: 'rectangle', x: 400, y: 60, width: 100, height: 40 },
    ] as unknown as Element[];
    expect(box(onOuterRow(els, ['x'], 'LR'), 'x')).toMatchObject({ x: 400, y: 228 });
    expect(box(onOuterRow(els, ['x'], 'TB'), 'x')).toMatchObject({ x: 348, y: 60 });
    expect(box(onOuterRow(els, ['x'], 'TB'), 'a')).toMatchObject({ x: 0, y: 0 });
  });
});

describe('an end state drawn on the outer row', () => {
  it('draws Cancelled below the rows its five states sit in, crossing fewer lines', () => {
    const els = layoutGraph(RIDE);
    expect(drawnCrossings(els)).toBeLessThanOrEqual(3);
    const cancelled = box(els, 'cancelled');
    for (const id of ['requested', 'nodrivers', 'accepted', 'dnoshow', 'rnoshow'])
      expect(box(els, id).y).toBeLessThan(cancelled.y);
  });

  it('keeps an end state in place where the outer row crosses no fewer lines', () => {
    const g = machine(
      ['n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'c', 'end'],
      'n0>n1 n1>n2 n0>n3 n2>n4 n1>n5 n2>c n3>c n4>c c>end n5>end',
      'right',
    );
    const els = layoutGraph(g);
    expect(offOuterRow(els, 'c')).toBe(true);
  });

  it('draws no outer row where the flow as placed crosses nothing', () => {
    const els = layoutGraph(machine(['a', 'b', 'c', 'x', 'end'], 'a>b b>c a>x b>x c>x x>end'));
    expect(drawnCrossings(els)).toBe(0);
  });
});
