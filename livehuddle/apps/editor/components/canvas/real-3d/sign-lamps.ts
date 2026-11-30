'use client';

// Real 3D's Room Sign lamps (docs/specs/009-elements/screen-and-room-sign.md "Room Sign", "In 3D"): the sign's model is
// built green (Free), so an In Use or Do Not Disturb sign gets its lamp and enamel strip again in the status's colour,
// a hair larger so they cover the model's. Laid only when the board's signs or a sign's status change (the meeting
// store says so, never per frame), and a free sign gets nothing, so its model's green shows. A tab with no Room Sign
// builds nothing.

import { useEffect, type RefObject } from 'react';
import * as THREE from 'three';
import {
  mountedFace,
  mountsOnWall,
  ROOM_SIGN_TONES,
  type Element,
  type RoomSignStatus,
} from '@livehuddle/document';
import { meetingLive, subscribeMeetingLive } from '@/lib/office/meeting-live';
import { RISE } from '@/lib/real-3d/models/kit';
import { frameToCanvas, pieceFrame, type PieceBox } from '@/lib/real-3d/piece-frame';
import { hungFrame } from '@/lib/real-3d/scene-pieces';
import type { Real3DEngine } from './useReal3DEngine';

/** Where one sign's lamp and strip sit: the canvas point of each (the model's frame, models/first.ts) and its yaw. */
export type SignLampPlace = {
  id: string;
  lamp: { x: number; y: number };
  strip: { x: number; y: number };
  yaw: number;
};

// The model's lamp and strip (models/first.ts 'room-sign'), in its frame: the lamp's middle 9 in from the plaque's
// left and 3.4 out from its back at height 57; the strip 2 to 4 in, 3.3 to 3.6 out, from 52 to 76 high.
const LAMP = { in: 9, out: 3.4, z: 57, r: 1.9, ry: 1.3 };
const STRIP = { in: 3, out: 3.5, z0: 52, z1: 76, w: 2.2, d: 0.3 };
/** How much larger the lit lamp is than the model's, so it covers it without fighting it. */
const OVER = 1.12;

/** Each Room Sign's lamp and strip on the canvas, hung on its wall as the model is (scene-pieces.ts hungFrame). */
export function signLampPlaces(
  elements: readonly Element[],
  board: readonly Element[] = elements,
): SignLampPlace[] {
  const out: SignLampPlace[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'room-sign') continue;
    const box = el as unknown as PieceBox;
    const face = mountsOnWall(el.shape, el.variant) ? mountedFace(el, board) : null;
    const f = face ? hungFrame(pieceFrame(box), box, face) : pieceFrame(box);
    const back = -f.D / 2;
    out.push({
      id: el.id,
      lamp: frameToCanvas(f, f.foot.x0 + LAMP.in, back + LAMP.out),
      strip: frameToCanvas(f, f.foot.x0 + STRIP.in, back + STRIP.out),
      yaw: f.yaw,
    });
  }
  return out;
}

/** The colour a sign's lamp is laid over in, or null for a free sign (its model's own green). */
export function lampTone(status: RoomSignStatus | undefined): string | null {
  return status === 'in-use' || status === 'dnd' ? ROOM_SIGN_TONES[status] : null;
}

type SignLamps = {
  object: THREE.Object3D;
  update: (places: readonly SignLampPlace[]) => void;
  dispose: () => void;
};

function createSignLamps(): SignLamps {
  const group = new THREE.Group();
  const lampGeometry = new THREE.SphereGeometry(1, 14, 7);
  const stripGeometry = new THREE.BoxGeometry(1, 1, 1);
  // Lit from within, as the Focus Light's dome: it glows the same whatever the scene's light.
  const materials = new Map<string, THREE.MeshBasicMaterial>();
  const material = (tone: string) => {
    let m = materials.get(tone);
    // Both sides: the stage's projection mirrors the floor, so a closed solid's outer faces wind backwards.
    if (!m)
      materials.set(
        tone,
        (m = new THREE.MeshBasicMaterial({ color: tone, side: THREE.DoubleSide })),
      );
    return m;
  };
  const clear = () => {
    for (const child of [...group.children]) group.remove(child);
  };
  return {
    object: group,
    update(places) {
      clear();
      for (const p of places) {
        const live = meetingLive(p.id);
        const tone = lampTone(live && 'status' in live ? live.status : undefined);
        if (!tone) continue;
        const lamp = new THREE.Mesh(lampGeometry, material(tone));
        lamp.position.set(p.lamp.x, p.lamp.y, LAMP.z * RISE);
        lamp.scale.set(LAMP.r * OVER, LAMP.ry * OVER, LAMP.r * OVER * RISE);
        lamp.rotation.z = p.yaw;
        const strip = new THREE.Mesh(stripGeometry, material(tone));
        strip.position.set(p.strip.x, p.strip.y, ((STRIP.z0 + STRIP.z1) / 2) * RISE);
        strip.scale.set(STRIP.w, STRIP.d, (STRIP.z1 - STRIP.z0) * RISE);
        strip.rotation.z = p.yaw;
        group.add(lamp, strip);
      }
    },
    dispose() {
      clear();
      lampGeometry.dispose();
      stripGeometry.dispose();
      for (const m of materials.values()) m.dispose();
    },
  };
}

export function useSceneSignLamps(
  engineRef: RefObject<Real3DEngine | null>,
  pieceBase: readonly Element[],
): void {
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const places = signLampPlaces(pieceBase);
    if (places.length === 0) return;
    const lamps = createSignLamps();
    e.scene.add(lamps.object);
    // Laid again only when a sign's colour changes: the store also speaks for a count, a name or a step near a sign.
    let last = '';
    const write = () => {
      const key = places
        .map((p) => {
          const live = meetingLive(p.id);
          return lampTone(live && 'status' in live ? live.status : undefined) ?? '';
        })
        .join('|');
      if (key === last) return;
      last = key;
      lamps.update(places);
    };
    write();
    const unsubscribe = subscribeMeetingLive(write);
    return () => {
      unsubscribe();
      e.scene.remove(lamps.object);
      lamps.dispose();
    };
  }, [engineRef, pieceBase]);
}
