'use client';

// Real 3D's Focus Lights (docs/specs/009-elements/team-pieces.md "Focus Light" "In Real 3D"): every lit dome on the tab
// drawn by one instanced mesh over its model's frosted one, red or green, a little larger so it wraps it. Written only
// when a light's state or the board's lights change (never per frame), and a light that is off is left out, so its
// model's frosted dome shows. A tab with no Focus Light builds nothing.

import * as THREE from 'three';
import { FOCUS_LIGHT_TONES } from '@livehuddle/document';
import { RISE } from '@/lib/real-3d/models/kit';
import { FOCUS_LIGHT_DOME_R, FOCUS_LIGHT_DOME_Z } from '@/lib/real-3d/models/team-utility';
import type { DeskLight } from '@/lib/office/focus-lights';

/** Where one light's dome sits on the canvas (its middle) and its id. */
export type FocusLightPlace = { id: string; x: number; y: number };

/** The most lit domes one mesh draws; past it the later lights stay frosted. */
export const MAX_FOCUS_LIGHTS = 128;
/** How much larger the lit dome is than the model's, so it covers it without fighting it. */
const OVER = 1.08;

export type FocusLights = {
  object: THREE.Object3D;
  /** Re-lays the lit domes: the board's lights and their states now. */
  update: (places: readonly FocusLightPlace[], states: ReadonlyMap<string, DeskLight>) => void;
  dispose: () => void;
};

const RED = new THREE.Color(FOCUS_LIGHT_TONES.red);
const GREEN = new THREE.Color(FOCUS_LIGHT_TONES.green);

/** How many lit domes there are for these places and states (pure, for the tests). */
export function litCount(
  places: readonly FocusLightPlace[],
  states: ReadonlyMap<string, DeskLight>,
): number {
  let n = 0;
  for (const p of places) {
    const light = states.get(p.id)?.light;
    if (light === 'red' || light === 'green') n++;
  }
  return Math.min(n, MAX_FOCUS_LIGHTS);
}

export function createFocusLights(): FocusLights {
  // An upper half dome, low poly, as the model's (models/team-utility.ts).
  const geometry = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  // The scene's floor plan is x and y, its height z: the half dome opens up z.
  geometry.rotateX(Math.PI / 2);
  // Lit from within: an unlit material, so it glows the same on the side away from the sun.
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_FOCUS_LIGHTS);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, RED);
  mesh.count = 0;
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3(
    FOCUS_LIGHT_DOME_R * OVER,
    FOCUS_LIGHT_DOME_R * OVER,
    FOCUS_LIGHT_DOME_R * OVER * RISE,
  );
  const turn = new THREE.Quaternion();
  return {
    object: mesh,
    update(places, states) {
      let n = 0;
      for (const p of places) {
        if (n >= MAX_FOCUS_LIGHTS) break;
        const light = states.get(p.id)?.light;
        if (light !== 'red' && light !== 'green') continue;
        at.set(p.x, p.y, FOCUS_LIGHT_DOME_Z * RISE);
        m.compose(at, turn, scale);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, light === 'red' ? RED : GREEN);
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
