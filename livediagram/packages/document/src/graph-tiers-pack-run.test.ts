import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  layoutGraph,
  resolveGraphInput,
  isBoxed,
  type BoxedElement,
  type GraphInput,
} from './index';

// docs/specs/015-api/mcp-server.md §4.7 "Systems sit in tiers": run 19's overview (round 7), its Core Services split
// by their callers and its Clients beside its Edge.
const graph = resolveGraphInput(
  JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ride-overview-run19-r7.json'), 'utf8')) as {
    graph: GraphInput;
  },
).graph!;

describe('run 19’s overview in tiers', () => {
  const laid = layoutGraph(graph).filter(isBoxed);
  const at = (id: string) => laid.find((b) => b.id === id) as BoxedElement;

  it('stands Clients beside Edge, level with it', () => {
    expect(at('g_edge').y).toBe(at('g_clients').y);
    expect(at('g_edge').x).toBeGreaterThan(at('g_clients').x + at('g_clients').width);
  });

  it('puts the services the gateway calls in the first row of Core Services, the rest under them', () => {
    const first = Math.max(...['trip', 'pricing', 'ratings'].map((id) => at(id).y));
    for (const id of ['matching', 'payments', 'notifications', 'maps', 'ml'])
      expect(at(id).y).toBeGreaterThan(first);
  });
}, 30_000);
