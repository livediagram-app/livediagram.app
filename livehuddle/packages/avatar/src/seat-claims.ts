// One sitter per seat (docs/specs/009-elements/chair.md "Sitting" and "Occupancy is presence"), from
// presence alone: which seats of a piece peers hold, where an arriving character sits or stops, and which of two
// people who sat on one seat at once keeps it. Every machine runs the same pure rules on the same presence, so they
// agree on the sitter without a lock. Pure: no React, no DOM.

import type { Rect } from '@liveworkspace/model-core/geometry-primitives';
import { seatsACharacter } from './office-geometry';
import { hasSceneBox, isSceneShape, type AvatarSceneElement } from './scene';
import { remapSeat, seatPoints, type Seat, type SeatedBox } from './seats';
import { isLecternShape, lecternAside } from './lectern';
import type { AvatarFacing, AvatarPoint } from './walk';

/**
 * Which seat a sitter holds (its `seatPoints` index), when they sat (their epoch ms), their random tiebreak, and how
 * many seats the piece had when that index was taken (`of`; absent from an older client), so a table that has since
 * grown or shrunk reads the seat it was (chair.md "A table that loses seats").
 */
export type SeatClaim = { index: number; at: number; tie: number; of?: number };

/** A claim's index for a seat the piece no longer has. */
export const SEAT_GONE = -1;

/** Our claim on sitting down now: the seat among `of`, this moment and a fresh random tiebreak. */
export function newSeatClaim(
  index: number,
  at = Date.now(),
  tie = Math.random(),
  of?: number,
): SeatClaim {
  return { index, at, tie, ...(of === undefined ? {} : { of }) };
}

/** A peer as the seat rules read their presence: where their feet are, what they sit on and their claim. */
export type SeatHolder = {
  x: number;
  y: number;
  seatedOn?: string | null;
  seat?: SeatClaim | null;
};

/** How far outside a piece a character stops when it cannot sit there, in canvas px. */
export const BESIDE_GAP = 12;

function nearestIndex(
  seats: readonly Seat[],
  from: AvatarPoint,
  among: (i: number) => boolean,
): number {
  let best = -1;
  let bestDistance = Infinity;
  seats.forEach((seat, i) => {
    if (!among(i)) return;
    const distance = Math.hypot(seat.x - from.x, seat.y - from.y);
    if (distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  return best;
}

const ANY = () => true;

/**
 * A peer's claim on a piece it sits on, read against the seats the piece has now. A claim that says how many seats it
 * was taken among (`of`) is remapped to the seat it was (`remapSeat`): index `SEAT_GONE` when the piece has lost it,
 * so it holds nothing until its sitter's machine stands them up (chair.md "A table that loses seats"). A packet
 * without a claim (an older client) holds the seat nearest its feet and counts as the earliest, since that client
 * never gives a seat up; so does an older claim (no `of`) on a seat the piece no longer has.
 */
export function claimOf(seats: readonly Seat[], holder: SeatHolder): SeatClaim {
  const claim = holder.seat;
  if (claim && Number.isInteger(claim.index) && claim.index >= 0) {
    const of = claim.of;
    if (typeof of === 'number' && Number.isInteger(of) && of > 0 && of !== seats.length) {
      const index = remapSeat(claim.index, of, seats.length);
      return { ...claim, index, of: seats.length };
    }
    if (claim.index < seats.length) return claim;
  }
  return { index: nearestIndex(seats, holder, ANY), at: 0, tie: 0 };
}

/** The seat indices of `el` the peers sitting on it hold (never a seat it has lost). */
export function takenSeats(
  el: SeatedBox & { id: string },
  peers: readonly SeatHolder[],
): Set<number> {
  const seats = seatPoints(el);
  const taken = new Set<number>();
  for (const peer of peers) {
    if (peer.seatedOn !== el.id) continue;
    const { index } = claimOf(seats, peer);
    if (index !== SEAT_GONE) taken.add(index);
  }
  return taken;
}

/** Whether claim `a` keeps a seat over claim `b`: the earlier sitter, then the lower tiebreak. */
export function claimBeats(a: SeatClaim, b: SeatClaim): boolean {
  return a.at !== b.at ? a.at < b.at : a.tie < b.tie;
}

/** A point `gap` outside the box, off the edge nearest `from` (or straight out from it, when `from` is outside). */
export function besideBox(box: Rect, from: AvatarPoint, gap = BESIDE_GAP): AvatarPoint {
  const x = Math.min(Math.max(from.x, box.x), box.x + box.width);
  const y = Math.min(Math.max(from.y, box.y), box.y + box.height);
  const edges = [
    { d: from.x - box.x, at: { x: box.x - gap, y } },
    { d: box.x + box.width - from.x, at: { x: box.x + box.width + gap, y } },
    { d: from.y - box.y, at: { x, y: box.y - gap } },
    { d: box.y + box.height - from.y, at: { x, y: box.y + box.height + gap } },
  ];
  let best = edges[0]!;
  for (const edge of edges) if (edge.d < best.d) best = edge;
  return best.at;
}

/**
 * Where a character stops when it cannot have a piece's seat: a step to the speaker's side at a Podium (venue-pieces.md
 * "Speaking from the Podium"), beside the piece off the edge nearest `from` for every other piece.
 */
function stopBeside(el: SeatedBox, seat: Seat, from: AvatarPoint): AvatarPoint {
  return isLecternShape(el.shape) ? lecternAside(seat, from) : besideBox(el, from);
}

/** Where a character sits: a seat's feet point, the way it then faces, and which seat it is. */
export type SeatChoice = { x: number; y: number; facing: AvatarFacing; index: number };

/**
 * What a character walking into a seating piece at `feet` does: sit on the seat nearest `aim` (where a click on the
 * piece landed, so a click on either end of a bench or a pod sits you there, Work Tracker 706; the feet when there is
 * no aim), facing the way that seat says (a meeting table's) or else away from the piece's back; or, when that seat is
 * taken, stop beside the piece, off the edge nearest the feet. A taken seat is never swapped for another (chair.md "A
 * taken seat can't be chosen", Work Tracker 1562): the press chose that one.
 */
export function seatOnArrival(
  el: SeatedBox & { id: string },
  feet: AvatarPoint,
  peers: readonly SeatHolder[],
  aim: AvatarPoint = feet,
): { sit: SeatChoice } | { stopAt: AvatarPoint } {
  const seats = seatPoints(el);
  const taken = takenSeats(el, peers);
  const index = nearestIndex(seats, aim, ANY);
  if (index < 0) return { stopAt: stopBeside(el, seats[0]!, feet) };
  if (taken.has(index)) return { stopAt: stopBeside(el, seats[index]!, feet) };
  const seat = seats[index]!;
  return {
    sit: {
      x: seat.x,
      y: seat.y,
      facing: seat.facing,
      index,
    },
  };
}

/**
 * Whether a press at `point` on the piece we sit on picks another of its seats (docs/specs/009-elements/chair.md
 * "Changing seats", Work Tracker 1562): the seat nearest the press is not the one our claim holds. A one-seat piece,
 * or a press nearest our own seat, keeps us where we are. Whether that seat is free is the arrival's to say
 * (seatOnArrival), as for a first sit.
 */
export function changesSeat(
  el: SeatedBox,
  point: AvatarPoint,
  claim: SeatClaim | null,
  feet: AvatarPoint,
): boolean {
  const seats = seatPoints(el);
  if (seats.length < 2) return false;
  const own = claimOf(seats, { ...feet, seat: claim }).index;
  const pressed = nearestIndex(seats, point, ANY);
  return pressed >= 0 && pressed !== own;
}

/**
 * Whether our own claim on `el` loses to a peer's on the same seat (two people who sat at once), and if so where we
 * stand: beside the piece, off the edge nearest our seat. Null while we keep the seat.
 */
export function seatToYield(
  el: SeatedBox & { id: string },
  claimed: SeatClaim,
  peers: readonly SeatHolder[],
): AvatarPoint | null {
  const seats = seatPoints(el);
  // Our own claim read as the peers read it: a seat the table lost is followSeat's to stand us up from, not a yield.
  const own = claimed.of === undefined ? claimed : claimOf(seats, { x: 0, y: 0, seat: claimed });
  if (own.index < 0 || own.index >= seats.length) return null;
  for (const peer of peers) {
    if (peer.seatedOn !== el.id) continue;
    const theirs = claimOf(seats, peer);
    // A peer's claim names a seat the piece has or SEAT_GONE, which never matches ours.
    if (theirs.index === own.index && claimBeats(theirs, own))
      return stopBeside(el, seats[own.index]!, seats[own.index]!);
  }
  return null;
}

/**
 * `seatToYield` for whatever we sit on, looked up on the board: null while standing, while the piece is gone or is
 * not a seat (nothing to give up), or while we keep it.
 */
export function yieldFrom<E extends AvatarSceneElement>(
  elements: readonly E[],
  seatedOn: string | null,
  own: SeatClaim | null,
  peers: readonly SeatHolder[],
): AvatarPoint | null {
  if (!seatedOn || !own) return null;
  const el = elements.find((e) => e.id === seatedOn);
  if (!el || !isSceneShape(el) || !seatsACharacter(el.shape)) return null;
  return seatToYield({ ...el, shape: el.shape }, own, peers);
}

/** How many seats the piece `id` has on the board, for a claim's `of`; undefined when it is gone or seats nobody. */
export function seatCountOn<E extends AvatarSceneElement>(
  elements: readonly E[],
  id: string,
): number | undefined {
  const el = elements.find((e) => e.id === id);
  if (!el || !isSceneShape(el) || !seatsACharacter(el.shape) || !hasSceneBox(el)) return undefined;
  return seatPoints({ ...el, shape: el.shape }).length;
}
