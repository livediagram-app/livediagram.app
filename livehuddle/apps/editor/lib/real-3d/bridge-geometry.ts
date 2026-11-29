// Real 3D's Bridge (docs/specs/009-elements/water-and-transport.md "Bridge"): the heights of its deck and steps along
// its span, shared by its model (models/transport.ts) and the tops characters stand on (scene-pieces padTops), so a
// character climbs exactly the steps that are drawn. A bridge whose middle lies on a Road or a Train Line is a
// footbridge high enough for a bus or a train to pass under; any other is a low bridge a step above the ground.
// Pure: no three.js, no DOM.
import { longRun, type Element } from '@livehuddle/document';
import { RISE } from './models/kit';
import type { PadTop } from './scene-pieces';

/** The low bridge's deck and its end steps' height, as built. */
export const BRIDGE_LOW_DECK = 4;
const BRIDGE_LOW_STEP = 2;
/** The footbridge's deck, as built: its underside clears a bus's or a train's roof (38 as built). */
export const BRIDGE_HIGH_DECK = 46;
/** The deck's thickness as built. */
export const BRIDGE_DECK_THICK = 4;
/** The footbridge's steps up at each end: how many, and the longest flight along the span (canvas px). */
export const BRIDGE_STEPS = 8;
const BRIDGE_FLIGHT = 80;

/** One stretch of the span: from `s0` to `s1` along it (canvas px), its top at `z` (as built). */
export type BridgeStep = { s0: number; s1: number; z: number };

/** The deck and steps along a span `length` long, ends first then the deck, low or high. */
export function bridgeProfile(length: number, high: boolean): BridgeStep[] {
  if (length <= 0) return [];
  if (!high) {
    const foot = Math.min(10, length / 8);
    return [
      { s0: 0, s1: foot, z: BRIDGE_LOW_STEP },
      { s0: length - foot, s1: length, z: BRIDGE_LOW_STEP },
      { s0: foot, s1: length - foot, z: BRIDGE_LOW_DECK },
    ];
  }
  const flight = Math.min(BRIDGE_FLIGHT, length * 0.3);
  const tread = flight / BRIDGE_STEPS;
  const out: BridgeStep[] = [];
  for (let i = 0; i < BRIDGE_STEPS; i++) {
    const z = ((i + 1) * BRIDGE_HIGH_DECK) / (BRIDGE_STEPS + 1);
    out.push({ s0: i * tread, s1: (i + 1) * tread, z });
    out.push({ s0: length - (i + 1) * tread, s1: length - i * tread, z });
  }
  out.push({ s0: flight, s1: length - flight, z: BRIDGE_HIGH_DECK });
  return out;
}

type Box = { x: number; y: number; width: number; height: number };

/** Whether a bridge stands over traffic: its middle lies on a Road or a Train Line. */
export function bridgeOverTraffic(bridge: Box, elements: readonly Element[]): boolean {
  const mx = bridge.x + bridge.width / 2;
  const my = bridge.y + bridge.height / 2;
  for (const el of elements) {
    if (el.type !== 'shape' || (el.shape !== 'road' && el.shape !== 'train-line')) continue;
    if (mx > el.x && mx < el.x + el.width && my > el.y && my < el.y + el.height) return true;
  }
  return false;
}

/** Every Bridge's steps and deck as raised tops a character stands on (models/transport.ts builds the same). */
export function bridgeTops(elements: readonly Element[]): PadTop[] {
  const out: PadTop[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'bridge') continue;
    const { horizontal, length, across } = longRun(el.width, el.height);
    for (const st of bridgeProfile(length, bridgeOverTraffic(el, elements))) {
      const mid = (st.s0 + st.s1) / 2;
      const half = (st.s1 - st.s0) / 2;
      out.push({
        cx: horizontal ? el.x + mid : el.x + el.width / 2,
        cy: horizontal ? el.y + el.height / 2 : el.y + mid,
        rx: horizontal ? half : across / 2,
        ry: horizontal ? across / 2 : half,
        box: true,
        z: st.z * RISE,
      });
    }
  }
  return out;
}
