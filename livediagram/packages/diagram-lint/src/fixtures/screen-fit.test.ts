import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildGraphTab, resolveGraphInput, type GraphInput } from '@livediagram/document';
import { routeMeasures } from './route-measures';

// docs/specs/015-api/mcp-server.md §4.7 "Long flows wrap to the screen" and "Systems sit in tiers": each fixture in
// screen-fit/ laid out through the MCP graph path and measured as the lint measures it. The zoom is the editor's fit
// at 1440 by 900 (1400 by 716 of canvas, 95% of it used, capped at 100%).
//
// Before the wrap (main, 2026-12-02): cicd-pipeline 2601x369 at 51%, make-tea 376x2162 at 31%, matching-service
// 3238x497 at 41%, order-states 728x1802 at 38%, onboarding-lanes 3424x711 at 39%. The system fixtures' crossings
// then: food-delivery 8, ride-sharing 22 (their caps below, so the layout choice never tangles them further).

const DIR = join(__dirname, 'screen-fit');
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
    zoom: Math.min(1, Math.min(1400 / w, 716 / h) * 0.95),
    crossings: m.crossings,
  };
};

describe('screen fit', () => {
  it('has a fixture for every case below', () => {
    expect(
      readdirSync(DIR)
        .filter((f) => f.endsWith('.json'))
        .sort(),
    ).toEqual(
      [
        'cicd-pipeline',
        'food-delivery',
        'make-tea',
        'matching-service',
        'onboarding-lanes',
        'online-shop',
        'order-states',
        'ride-sharing',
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

  it('lays a small system out in tiers with no crossing lines', () => {
    const { zoom, crossings } = measure('online-shop');
    expect(crossings).toBe(0);
    expect(zoom).toBeGreaterThanOrEqual(0.55);
  });

  it.each([
    ['food-delivery', 8],
    ['ride-sharing', 22],
  ] as const)('never draws %s with more crossings than before (%i)', (name, cap) => {
    expect(measure(name).crossings).toBeLessThanOrEqual(cap);
  });
});
