'use client';

// The Focus Light and the Hot Desk's status dot (docs/specs/009-elements/team-pieces.md "Focus Light"): each light's
// desk, worked out from the board alone when it changes; the person presence says sits at that desk; and the light
// their status gives, red, green or off. Published to a module store keyed by element id (a light's and a Hot Desk's),
// read by each light's face, each Hot Desk's card and the 3D scene's one dome mesh, each of which wakes only when its
// own entry changes. Nothing per step: who sits where and their statuses change only when someone sits, stands or
// picks a status, so the hook reads the coarse copy of the peers.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Element } from '@livehuddle/document';
import type { AvatarStatus } from '@livehuddle/avatar/status';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';

/** The light a status gives: red asks people not to drop by, green says they are at their desk, off is nobody. */
export type FocusLightColour = 'red' | 'green' | 'off';

export type DeskLight = {
  light: FocusLightColour;
  // Who sits at the desk: their name, null when nobody does.
  who: string | null;
  self: boolean;
  status: AvatarStatus | null;
  // The light found a desk (a Hot Desk's entry always has one).
  desk: boolean;
};

/** The desks a Focus Light reads (team-pieces.md "Its desk"). */
export const FOCUS_LIGHT_DESKS: ReadonlySet<string> = new Set([
  'desk',
  'hot-desk',
  'standing-desk',
]);
/** How far outside a desk's box a light may stand and still be its (canvas px). */
export const FOCUS_LIGHT_REACH = 24;

const RED: ReadonlySet<AvatarStatus> = new Set(['focus', 'dnd', 'meeting', 'busy']);
const OFF: ReadonlySet<AvatarStatus> = new Set(['away', 'lunch', 'break']);

/** The light for someone at the desk with this status (none: green, they are there). */
export function focusLightOf(status: AvatarStatus | null | undefined): FocusLightColour {
  if (status && RED.has(status)) return 'red';
  if (status && OFF.has(status)) return 'off';
  return 'green';
}

type Box = { id: string; x: number; y: number; width: number; height: number };

/** The gap from a point to a box's edge (0 inside it). */
function gapTo(p: { x: number; y: number }, b: Box): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.width));
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.height));
  return Math.hypot(dx, dy);
}

/**
 * A light's desk: the smallest desk whose box holds the light's middle, else the nearest whose box comes within
 * FOCUS_LIGHT_REACH of it, else null. Ties keep board order.
 */
export function focusLightDesk(light: Box, desks: readonly Box[]): string | null {
  const p = { x: light.x + light.width / 2, y: light.y + light.height / 2 };
  let best: { id: string; gap: number; area: number } | null = null;
  for (const d of desks) {
    const gap = gapTo(p, d);
    if (gap > FOCUS_LIGHT_REACH) continue;
    const area = d.width * d.height;
    if (!best || gap < best.gap || (gap === best.gap && area < best.area))
      best = { id: d.id, gap, area };
  }
  return best?.id ?? null;
}

/** The board's lights, each with its desk, and its Hot Desks: once per board change. */
export function focusLightPlaces(elements: readonly Element[]): {
  lights: ReadonlyMap<string, string | null>;
  hotDesks: readonly string[];
} {
  const desks: Box[] = [];
  const lights: Box[] = [];
  const hotDesks: string[] = [];
  for (const el of elements) {
    if (el.type !== 'shape') continue;
    if (el.shape === 'focus-light') lights.push(el);
    else if (FOCUS_LIGHT_DESKS.has(el.shape)) {
      desks.push(el);
      if (el.shape === 'hot-desk') hotDesks.push(el.id);
    }
  }
  return {
    lights: new Map(lights.map((l) => [l.id, focusLightDesk(l, desks)] as const)),
    hotDesks,
  };
}

export type Sitter = {
  name: string;
  status: AvatarStatus | null;
  seatedOn: string | null;
  self: boolean;
};

const NOBODY = (desk: boolean): DeskLight => ({
  light: 'off',
  who: null,
  self: false,
  status: null,
  desk,
});

/** Each light's and Hot Desk's state from who sits where (pure, for the tests). Your own seat wins a tie. */
export function deskLights(
  places: ReturnType<typeof focusLightPlaces>,
  sitters: readonly Sitter[],
): Map<string, DeskLight> {
  const atDesk = new Map<string, Sitter>();
  for (const s of sitters) {
    if (!s.seatedOn) continue;
    const had = atDesk.get(s.seatedOn);
    if (!had || (s.self && !had.self)) atDesk.set(s.seatedOn, s);
  }
  const stateOf = (deskId: string | null): DeskLight => {
    const s = deskId ? atDesk.get(deskId) : undefined;
    if (!s) return NOBODY(deskId !== null);
    return {
      light: focusLightOf(s.status),
      who: s.name,
      self: s.self,
      status: s.status,
      desk: true,
    };
  };
  const out = new Map<string, DeskLight>();
  for (const [id, desk] of places.lights) out.set(id, stateOf(desk));
  for (const id of places.hotDesks) out.set(id, stateOf(id));
  return out;
}

const same = (a: DeskLight | undefined, b: DeskLight) =>
  !!a &&
  a.light === b.light &&
  a.who === b.who &&
  a.self === b.self &&
  a.status === b.status &&
  a.desk === b.desk;

let lights = new Map<string, DeskLight>();
const listeners = createListeners();

/** Publish the states; an unchanged entry keeps its object, and nothing wakes when none changed. */
export function setDeskLights(next: ReadonlyMap<string, DeskLight>): void {
  let changed = next.size !== lights.size;
  const merged = new Map<string, DeskLight>();
  for (const [id, state] of next) {
    const before = lights.get(id);
    if (before && same(before, state)) merged.set(id, before);
    else {
      merged.set(id, state);
      changed = true;
    }
  }
  if (!changed) return;
  lights = merged;
  listeners.notify();
}

/** Every entry now, for the 3D dome mesh (it reads them all at once when told something changed). */
export const deskLightsNow = (): ReadonlyMap<string, DeskLight> => lights;
export const subscribeDeskLights = listeners.subscribe;

/** One light's or Hot Desk's state, waking only when it changes; undefined before the board is read. */
export function useDeskLight(id: string): DeskLight | undefined {
  return useSyncExternalStore(
    listeners.subscribe,
    () => lights.get(id),
    () => undefined,
  );
}

type Peer = {
  id: string;
  name: string;
  avatar: { seatedOn?: string | null; status?: AvatarStatus | null };
};

export function useFocusLights({
  elements,
  peers,
  self,
}: {
  elements: readonly Element[];
  // The coarse copy of the peers on this tab.
  peers: readonly Peer[];
  // You, while walking: your name, your shown status and the seat you hold.
  self: { name: string; status: AvatarStatus | null; seatedOn: string | null } | null;
}): void {
  const places = useMemo(() => focusLightPlaces(elements), [elements]);
  const any = places.lights.size > 0 || places.hotDesks.length > 0;
  const selfName = self?.name;
  const selfStatus = self?.status ?? null;
  const selfSeat = self?.seatedOn ?? null;
  useEffect(() => {
    if (!any) {
      setDeskLights(new Map());
      return;
    }
    const sitters: Sitter[] = [];
    for (const p of peers)
      if (p.avatar.seatedOn)
        sitters.push({
          name: p.name,
          status: p.avatar.status ?? null,
          seatedOn: p.avatar.seatedOn,
          self: false,
        });
    if (selfName !== undefined && selfSeat)
      sitters.push({ name: selfName, status: selfStatus, seatedOn: selfSeat, self: true });
    setDeskLights(deskLights(places, sitters));
  }, [any, places, peers, selfName, selfStatus, selfSeat]);
  // Leaving the board takes every light off.
  useEffect(() => () => setDeskLights(new Map()), []);
}

/** For tests: forget every light. */
export function resetDeskLights(): void {
  lights = new Map();
  listeners.notify();
}
