// What hovering a taken seat says while walking (docs/specs/009-elements/chair.md "A taken seat can't be chosen", Work
// Tracker 1562): the seat a press there would choose (the one nearest where the pointer meets the piece's model, as a
// press picks it, seat-claims.ts seatOnArrival) is held by a peer, so the tip names them. Peers come first, the scene
// second: with nobody seated nothing is picked at all.

import type { Element } from '@livehuddle/document';
import { seatsACharacter } from '@livehuddle/avatar/office-geometry';
import { seatPoints } from '@livehuddle/avatar/seats';
import { claimOf, type SeatHolder } from '@livehuddle/avatar/seat-claims';
import { real3DPickAt } from './real-3d-pick';

/** A peer as the tip reads them: their name and the seat their presence holds. */
type SeatedPeer = { name: string; avatar: SeatHolder };

/** The tip's words for a seat held by `name`. */
export const seatTakenText = (name: string): string =>
  name.trim() ? `Taken by ${name.trim()}` : 'Taken';

/**
 * The words for the seat a press at the point would choose, when a peer holds it; null over anything else (a free
 * seat, a piece that seats nobody, the floor), when nobody sits on this tab, or when Real 3D is not drawing.
 */
export function seatTakenHoverText(
  clientX: number,
  clientY: number,
  elements: readonly Element[],
  peers: readonly SeatedPeer[],
): string | null {
  if (!peers.some((p) => p.avatar.seatedOn)) return null;
  const hit = real3DPickAt(clientX, clientY);
  // Only a press that meets a model picks a piece (useCanvasSurfaceGestures' walkPressTarget).
  if (!hit?.id || hit.z === undefined) return null;
  const el = elements.find((e) => e.id === hit.id);
  if (!el || el.type !== 'shape' || !seatsACharacter(el.shape)) return null;
  const seats = seatPoints({ ...el, shape: el.shape });
  let nearest = -1;
  let best = Infinity;
  seats.forEach((s, i) => {
    const d = Math.hypot(s.x - hit.point.x, s.y - hit.point.y);
    if (d < best) {
      best = d;
      nearest = i;
    }
  });
  if (nearest < 0) return null;
  for (const peer of peers) {
    if (peer.avatar.seatedOn !== el.id) continue;
    if (claimOf(seats, peer.avatar).index === nearest) return seatTakenText(peer.name);
  }
  return null;
}
