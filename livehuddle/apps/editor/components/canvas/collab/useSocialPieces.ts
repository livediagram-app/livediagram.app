'use client';

// Where your character stands among the social pieces (docs/specs/009-elements/social-pieces.md "Jukebox", "Arcade
// Machine", "The game panel"): the jukebox whose area holds you, which the one audio element plays, the arcade machine
// you stand at, whose Insert Coin bubble shows for you, and the Ping-Pong Table you stand at, whose Play or Watch
// bubble does. The pieces are picked out of the board once per change of the elements;
// each move of your feet then checks only those few, and a store changes only when the answer does, so a step
// re-renders nothing.

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import {
  jukeboxPlays,
  pieceFacing,
  pointInPolygon,
  roomFloorPolygon,
  roomInterior,
  type Element,
} from '@livehuddle/document';
import type { SeatFacing } from '@livehuddle/avatar/facing';
import { bubbleSide, signGrid, type PieceBubbleSide } from '@livehuddle/avatar/piece-bubble';
import { setJukeboxArea } from '@/lib/jukebox-listening';

/** How far round a jukebox standing in no room it is heard, from its base. */
export const JUKEBOX_RADIUS = 280;
/** How near an arcade machine's front your feet must be for its bubble. */
export const ARCADE_REACH = 24;
/** How near a Ping-Pong Table's box your feet must be for its bubble (social-pieces.md "The game panel"). */
export const PING_PONG_REACH = 24;

type Box = { id: string; x: number; y: number; width: number; height: number };
type Jukebox = Box & { source?: string };
type Arcade = Box & { chairFacing?: SeatFacing };
type Point = { x: number; y: number };
// A room, with its floor as drawn when it is turned or drawn wall by wall (docs/specs/009-elements/office.md "A Room
// turns", room-floor-polygon.ts in @livehuddle/document), worked out once per board change.
type Room = Box & { floor?: readonly Point[] | null };

let nearArcade: string | null = null;
// Where that machine's Insert Coin shows: above it, or beside (or below) it when a Room Sign stands where it would
// rise (piece-bubble.ts).
let nearArcadeSide: PieceBubbleSide = 'above';
const arcadeListeners = createListeners();

function setNearArcade(id: string | null, side: PieceBubbleSide = 'above'): void {
  if (nearArcade === id && nearArcadeSide === side) return;
  nearArcade = id;
  nearArcadeSide = side;
  arcadeListeners.notify();
}

/** Whether your character stands at this arcade machine; changes only for the machine it concerns. */
export function useNearArcade(id: string): boolean {
  return useSyncExternalStore(
    arcadeListeners.subscribe,
    () => nearArcade === id,
    () => false,
  );
}

/** Where the Insert Coin bubble of this machine shows while you stand at it (Work Tracker 793). */
export function useArcadeBubbleSide(id: string): PieceBubbleSide {
  return useSyncExternalStore(
    arcadeListeners.subscribe,
    () => (nearArcade === id ? nearArcadeSide : 'above'),
    () => 'above',
  );
}

// The Ping-Pong Table you stand at, whose Play or Watch bubble shows for you: one id, changing only when it does.
let nearPingPong: string | null = null;
const pingPongListeners = createListeners();

function setNearPingPong(id: string | null): void {
  if (nearPingPong === id) return;
  nearPingPong = id;
  pingPongListeners.notify();
}

/** Whether your character stands (or sits) at this Ping-Pong Table; changes only for the table it concerns. */
export function useNearPingPong(id: string): boolean {
  return useSyncExternalStore(
    pingPongListeners.subscribe,
    () => nearPingPong === id,
    () => false,
  );
}

const inside = (p: Point, b: { x: number; y: number; width: number; height: number }) =>
  p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;

// Whether a room's floor holds `p`: its floor polygon when it has one, else its upright interior.
const onFloor = (p: Point, r: Room) =>
  r.floor ? pointInPolygon(p, r.floor) : inside(p, roomInterior(r));

/** A room with its floor polygon (null for an upright box room), for `jukeboxAt`. */
export function jukeboxRoomOf(el: Box & { rotation?: unknown; roomOutline?: unknown }): Room {
  return {
    id: el.id,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    floor: roomFloorPolygon(el),
  };
}

const baseOf = (b: Box): Point => ({ x: b.x + b.width / 2, y: b.y + b.height * 0.9 });

// The room each jukebox stands in depends on the board, not on your feet: kept per rooms list (the hook's memoised
// one, so a walk reuses it) and per jukebox, so each step costs one look-up per jukebox, not a scan of every room.
const roomCache = new WeakMap<readonly Room[], WeakMap<Box, Room | null>>();

// The innermost (smallest) room a jukebox's base stands in, or null.
function jukeboxRoom(b: Box, rooms: readonly Room[]): Room | null {
  let byJukebox = roomCache.get(rooms);
  if (!byJukebox) roomCache.set(rooms, (byJukebox = new WeakMap()));
  const cached = byJukebox.get(b);
  if (cached !== undefined) return cached;
  const base = baseOf(b);
  let best: Room | null = null;
  for (const r of rooms) {
    if (!onFloor(base, r)) continue;
    if (!best || r.width * r.height < best.width * best.height) best = r;
  }
  byJukebox.set(b, best);
  return best;
}

/**
 * The jukebox whose area holds `feet`: the innermost room's jukebox when you stand in a room that has one, else the
 * nearest roomless jukebox within its radius. Null when none.
 */
export function jukeboxAt(
  feet: Point,
  jukeboxes: readonly Jukebox[],
  rooms: readonly Room[],
): Jukebox | null {
  if (jukeboxes.length === 0) return null;
  const roomOf = (b: Box) => jukeboxRoom(b, rooms);
  const feetRooms = rooms
    .filter((r) => onFloor(feet, r))
    .sort((a, c) => a.width * a.height - c.width * c.height);
  let best: Jukebox | null = null;
  let bestRank = Infinity;
  let bestDistance = Infinity;
  for (const j of jukeboxes) {
    const room = roomOf(j);
    const base = baseOf(j);
    const distance = Math.hypot(base.x - feet.x, base.y - feet.y);
    let rank: number;
    if (room) {
      rank = feetRooms.findIndex((r) => r.id === room.id);
      if (rank < 0) continue;
    } else {
      if (distance > JUKEBOX_RADIUS) continue;
      rank = feetRooms.length;
    }
    if (rank < bestRank || (rank === bestRank && distance < bestDistance)) {
      best = j;
      bestRank = rank;
      bestDistance = distance;
    }
  }
  return best;
}

// The floor in front of an arcade machine at its facing (docs/specs/009-elements/furniture-facing.md): below it facing
// down, just behind its base facing up, and beside its base on the side its front faces.
function arcadeFront(a: Arcade): Box {
  const facing = pieceFacing({ shape: 'arcade-machine', chairFacing: a.chairFacing });
  const base = { id: a.id, y: a.y + a.height * 0.6, height: a.height * 0.4 + ARCADE_REACH };
  switch (facing) {
    case 'e':
      return { ...base, x: a.x - ARCADE_REACH, width: a.width * 0.3 + ARCADE_REACH };
    case 'w':
      return { ...base, x: a.x + a.width * 0.7, width: a.width * 0.3 + ARCADE_REACH };
    case 's':
      return {
        id: a.id,
        // Its base starts 52/112 down its box (office-geometry.ts, a cabinet as deep as it really is): the floor
        // just behind that, where a walk to its front stops.
        x: a.x - ARCADE_REACH,
        y: a.y + a.height * (52 / 112) - ARCADE_REACH - 8,
        width: a.width + 2 * ARCADE_REACH,
        height: ARCADE_REACH + 8 + a.height * 0.2,
      };
    default:
      return { ...base, x: a.x - ARCADE_REACH, width: a.width + 2 * ARCADE_REACH };
  }
}

/** The arcade machine whose front `feet` stand at, or null. */
export function arcadeAt(feet: Point, arcades: readonly Arcade[]): string | null {
  for (const a of arcades) if (inside(feet, arcadeFront(a))) return a.id;
  return null;
}

/** The Ping-Pong Table whose box, grown by PING_PONG_REACH, holds `feet` (a seat at either end is inside it), or null. */
export function pingPongAt(feet: Point, tables: readonly Box[]): string | null {
  const r = PING_PONG_REACH;
  for (const t of tables)
    if (inside(feet, { x: t.x - r, y: t.y - r, width: t.width + 2 * r, height: t.height + 2 * r }))
      return t.id;
  return null;
}

export function useSocialPieces({
  active,
  feet,
  elements,
}: {
  // In Avatar mode: out of it, nothing plays and no bubble shows.
  active: boolean;
  feet: Point | null;
  elements: readonly Element[];
}): void {
  const pieces = useMemo(() => {
    const jukeboxes: Jukebox[] = [];
    const arcades: Arcade[] = [];
    const tables: Box[] = [];
    const rooms: Room[] = [];
    const signs: Box[] = [];
    for (const el of elements) {
      if (el.type !== 'shape') continue;
      // One with no source plays the first built-in tune (social-pieces.md "Jukebox").
      if (el.shape === 'jukebox') jukeboxes.push({ ...el, source: jukeboxPlays(el.jukeboxSource) });
      else if (el.shape === 'arcade-machine') arcades.push(el);
      else if (el.shape === 'ping-pong-table') tables.push(el);
      else if (el.shape === 'room') rooms.push(jukeboxRoomOf(el));
      else if (el.shape === 'room-sign') signs.push(el);
    }
    // Where each machine's bubble shows, each reading only the signs near it (piece-bubble.ts).
    const grid = signs.length > 0 && arcades.length > 0 ? signGrid(signs) : null;
    const sides = new Map(grid ? arcades.map((a) => [a.id, bubbleSide(a, grid)] as const) : []);
    return { jukeboxes, arcades, tables, rooms: jukeboxes.length > 0 ? rooms : [], sides };
  }, [elements]);
  const fx = feet?.x;
  const fy = feet?.y;
  useEffect(() => {
    if (!active || fx === undefined || fy === undefined) {
      setJukeboxArea(null, null);
      setNearArcade(null);
      setNearPingPong(null);
      return;
    }
    const at = { x: fx, y: fy };
    const jukebox = jukeboxAt(at, pieces.jukeboxes, pieces.rooms);
    setJukeboxArea(jukebox?.id ?? null, jukebox?.source ?? null);
    const arcade = arcadeAt(at, pieces.arcades);
    setNearArcade(arcade, (arcade !== null && pieces.sides.get(arcade)) || 'above');
    setNearPingPong(pingPongAt(at, pieces.tables));
  }, [active, fx, fy, pieces]);
  // Leaving the board (a tab switch, the editor closing) stops the music.
  useEffect(
    () => () => {
      setJukeboxArea(null, null);
      setNearArcade(null);
      setNearPingPong(null);
    },
    [],
  );
}
