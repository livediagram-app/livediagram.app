// A Signpost's arms in Real 3D (docs/specs/009-elements/team-pieces.md "In Real 3D"): the boards the flat face shows
// (the three nearest places, nearest on top), each named as its board names it and turned to point from the post's
// foot at its place's arrival, and which arm a press lands on from the height it meets the post at. Pure but
// for `signpostArmPressedAt`, which asks the drawing scene's picker: no three.js, no DOM.

import { SIGNPOST_BOARDS } from '@livehuddle/document';
import { RISE } from './models/kit';
import { real3DPieceHitAt } from './real-3d-pick';
import {
  signpostBoardName,
  signpostBoards,
  signpostFoot,
  type SpacePlace,
  type WayBox,
} from '@/lib/wayfinding';

/** One arm: the place it walks to, its name as the board shows it, and the canvas angle it points along (radians). */
export type SignpostArm = { placeId: string; name: string; angle: number };

/** Each arm's band on the post, top to bottom: its underside, in model height before the scene's rise. */
export const SIGNPOST_ARM_Z = [60, 44, 28] as const;
/** How tall each arm board is, in model height before the rise. */
export const SIGNPOST_ARM_H = 13;
/** How far round (radians) an arm may turn before the signpost is built again: about half a degree. */
const ANGLE_STEP = 0.01;

/** A signpost's arms on its tab: its boards' places, each with the way it points from the post. */
export function signpostArms(el: WayBox, places: readonly SpacePlace[]): SignpostArm[] {
  const foot = signpostFoot(el);
  return signpostBoards(places, foot, SIGNPOST_BOARDS).map(({ place }) => ({
    placeId: place.id,
    name: signpostBoardName(place.name),
    angle: Math.atan2(place.arrival.y - foot.y, place.arrival.x - foot.x),
  }));
}

/**
 * What a signpost's model is built from, as a key: its arms' names and angles (to half a degree), so a rename or a
 * place moved far enough to turn an arm builds it again and nothing else does.
 */
export function signpostArmsKey(arms: readonly SignpostArm[]): string {
  return arms.map((a) => `${Math.round(a.angle / ANGLE_STEP)}:${a.name}`).join('\u0001');
}

/**
 * The arm a press meets the post at (`z` in model height before the rise, or null when unknown), among `count` arms:
 * the one whose band holds it, a little slack either side; else the top arm (a press on the post, the cap or the
 * mound walks to the nearest place).
 */
export function signpostArmAtHeight(z: number | null, count: number): number {
  if (z === null || !Number.isFinite(z)) return 0;
  const slack = 1.5;
  for (let i = 0; i < Math.min(count, SIGNPOST_ARM_Z.length); i++) {
    const z0 = SIGNPOST_ARM_Z[i]!;
    if (z >= z0 - slack && z <= z0 + SIGNPOST_ARM_H + slack) return i;
  }
  return 0;
}

/**
 * Which arm of the Signpost `id` a press at a client point lands on in Real 3D's scene (team-pieces.md "Pressing an
 * arm in Real 3D"): by the height it meets the post at; the top arm when it meets the post elsewhere, or when Real 3D
 * is not drawing (the flat face's own arrows take their presses).
 */
export function signpostArmPressedAt(clientX: number, clientY: number, id: string): number {
  const hit = real3DPieceHitAt(clientX, clientY);
  if (!hit || hit.id !== id || hit.z === null) return 0;
  return signpostArmAtHeight(hit.z / RISE, SIGNPOST_ARM_Z.length);
}
