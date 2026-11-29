// Real 3D's Bridge (docs/specs/009-elements/water-and-transport.md "Bridge").
import { describe, expect, it } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import {
  BRIDGE_HIGH_DECK,
  BRIDGE_LOW_DECK,
  BRIDGE_STEPS,
  bridgeOverTraffic,
  bridgeProfile,
  bridgeTops,
} from './bridge-geometry';
import { buildModel } from './models';
import { pieceFrame } from './piece-frame';
import { pieceTones } from './piece-tones';
import { FLOOR_STEP_REACH, floorHeightAt, padTops } from './scene-pieces';
import { RISE } from './models/kit';

const el = (
  id: string,
  kind: 'bridge' | 'road' | 'train-line' | 'river',
  x: number,
  y: number,
  w: number,
  h: number,
) =>
  ({ ...createShape(kind, x, y), id, width: w, height: h }) as Extract<Element, { type: 'shape' }>;

describe('a bridge’s profile', () => {
  it('is a low deck with a step at each end', () => {
    const p = bridgeProfile(240, false);
    expect(p.map((s) => s.z)).toEqual([2, 2, BRIDGE_LOW_DECK]);
    expect(p[2]).toMatchObject({ s0: 10, s1: 230 });
  });

  it('over traffic climbs a flight of steps at each end to a deck a bus clears', () => {
    const p = bridgeProfile(320, true);
    expect(p).toHaveLength(2 * BRIDGE_STEPS + 1);
    const deck = p.at(-1)!;
    expect(deck.z).toBe(BRIDGE_HIGH_DECK);
    // Every step rises from the last, and the flights are mirror images.
    const up = p.filter((_, i) => i % 2 === 0 && i < 2 * BRIDGE_STEPS).map((s) => s.z);
    expect(up).toEqual([...up].sort((a, b) => a - b));
    expect(p[0]!.s0).toBe(0);
    expect(p[1]!.s1).toBe(320);
    expect(bridgeProfile(0, true)).toEqual([]);
  });

  it('is high only when its middle lies on a road or a train line', () => {
    const bridge = el('b', 'bridge', 100, 0, 96, 300);
    expect(bridgeOverTraffic(bridge, [bridge, el('r', 'road', 0, 80, 400, 136)])).toBe(true);
    expect(bridgeOverTraffic(bridge, [bridge, el('t', 'train-line', 0, 100, 400, 96)])).toBe(true);
    expect(bridgeOverTraffic(bridge, [bridge, el('w', 'river', 0, 80, 400, 136)])).toBe(false);
  });
});

describe('standing on a bridge', () => {
  it('lifts a character onto its deck and its steps, as built', () => {
    const bridge = el('b', 'bridge', 100, 0, 96, 300);
    const road = el('r', 'road', 0, 82, 400, 136);
    const tops = padTops([road, bridge]);
    expect(tops).toEqual(bridgeTops([road, bridge]));
    expect(floorHeightAt(tops, 148, 150, 0)).toBeCloseTo(BRIDGE_HIGH_DECK * RISE);
    expect(floorHeightAt(tops, 148, 2, 0)).toBeGreaterThan(0);
    expect(floorHeightAt(tops, 148, 2, 0)).toBeLessThan(BRIDGE_HIGH_DECK * RISE);
    expect(floorHeightAt(tops, 20, 150, 0)).toBe(0);
    // Down the canvas or across, the same deck.
    const across = el('a', 'bridge', 0, 100, 300, 96);
    expect(floorHeightAt(bridgeTops([across]), 150, 148, 0)).toBeCloseTo(BRIDGE_LOW_DECK * RISE);
  });

  it('keeps a walker on the road beneath a footbridge on the ground, and lifts one up its steps', () => {
    const bridge = el('b', 'bridge', 100, 0, 96, 300);
    const road = el('r', 'road', 0, 82, 400, 136);
    const tops = padTops([road, bridge]);
    const deck = BRIDGE_HIGH_DECK * RISE;
    // Walking along the road, under the deck: the deck is far above, so the floor stays the road.
    for (let x = 0; x <= 400; x += 10) expect(floorHeightAt(tops, x, 150, 0, 0)).toBe(0);
    // Up the steps from the end, one step at a time, then across the deck and down the far side.
    let at = 0;
    const climbed: number[] = [];
    for (let y = -4; y <= 304; y += 2) {
      at = floorHeightAt(tops, 148, y, 0, at);
      climbed.push(at);
    }
    expect(Math.max(...climbed)).toBeCloseTo(deck);
    expect(climbed.at(-1)).toBe(0);
    for (let i = 1; i < climbed.length; i++)
      expect(Math.abs(climbed[i]! - climbed[i - 1]!)).toBeLessThanOrEqual(FLOOR_STEP_REACH);
    // On the deck, it stays on the deck.
    expect(floorHeightAt(tops, 148, 150, 0, deck)).toBeCloseTo(deck);
    // A Stage's deck and an Avatar Pad are still stepped onto from the ground.
    expect(floorHeightAt([{ cx: 0, cy: 0, rx: 10, ry: 10, box: true, z: 24 }], 0, 0, 0, 0)).toBe(
      24,
    );
    expect(floorHeightAt([{ cx: 0, cy: 0, rx: 10, ry: 10 }], 0, 0, 19.6, 0)).toBe(19.6);
  });

  it('builds the footbridge taller than the low bridge', () => {
    const bridge = { ...el('b', 'bridge', 0, 0, 96, 300), chairFacing: 'n' as const };
    const top = (high: boolean) => {
      const m = buildModel('bridge', {
        f: pieceFrame(bridge),
        t: pieceTones(null, '#e6e9ee', '#334155'),
        seats: [],
        high,
      });
      let z = 0;
      for (let i = 2; i < m.positions.length; i += 3) z = Math.max(z, m.positions[i]!);
      return z;
    };
    expect(top(true)).toBeGreaterThan(BRIDGE_HIGH_DECK);
    expect(top(false)).toBeLessThan(BRIDGE_HIGH_DECK / 2);
  });
});
