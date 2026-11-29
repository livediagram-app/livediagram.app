// Rooms lit after dark (docs/specs/008-canvas/sky-and-weather.md "Rooms are lit after dark"): inside a Room, a Corridor
// or an Office Pod, every lit surface under the walls' top takes a warm white ceiling light on top of the sky's, so
// furniture, people and floors read clearly at night while outdoors stays night; and every part a model marks as lit
// from within (a lamp's shade, a lantern's glass: a vertex colour brighter than white) glows after dark.
//
// One patch to three's Lambert shader chunks, made once before any program compiles, so every lit material in the
// scene (the shared ones, the figures', the creatures') takes it with no material of its own. Its inputs are three
// shared uniforms held in Float32Arrays, which three's uniform cloning keeps by reference, so setting them reaches every
// program: the light's colour and how many boxes, the boxes, and the glow. By day the box count is 0 and the shader
// skips the loop entirely.

import * as THREE from 'three';
import type { Box } from '@/lib/real-3d/indoor-boxes';

/** How many room boxes the shader holds: the nearest to the view when a board has more (blueprint "Rooms lit"). */
export const ROOM_LIGHT_MAX = 32;
/** How high the ceiling light reaches, canvas px: just under a room wall's risen top (152 x 1.2), so a roof stays dark. */
export const ROOM_LIGHT_TOP = 180;
/** The ceiling light's warm white, and its strength at full night (added to the sky light, three's units). */
export const ROOM_LIGHT_COLOUR = 0xfff0d8;
export const ROOM_LIGHT_STRENGTH = 0.62;
/** How strongly a part lit from within glows at full night, over what the sky gives it. */
export const PART_GLOW_STRENGTH = 0.75;

/** rgb: the light (colour times strength, linear); w: how many boxes are live (0 by day). */
const LIGHT = new Float32Array(4);
const BOXES = new Float32Array(ROOM_LIGHT_MAX * 4);
/** x: the parts' glow (0 by day). */
const GLOW = new Float32Array(4);

const PARS = /* glsl */ `
#ifdef LAMBERT
uniform vec4 uRoomLight;
uniform vec4 uRoomBoxes[ ${ROOM_LIGHT_MAX} ];
uniform vec4 uPartGlow;
#endif
`;

const END = /* glsl */ `
#ifdef LAMBERT
if ( uRoomLight.w > 0.5 && geometryPosition.z < ${ROOM_LIGHT_TOP.toFixed(1)} ) {
  for ( int i = 0; i < ${ROOM_LIGHT_MAX}; i ++ ) {
    if ( float( i ) >= uRoomLight.w ) break;
    vec4 b = uRoomBoxes[ i ];
    if ( geometryPosition.x >= b.x && geometryPosition.x <= b.z && geometryPosition.y >= b.y && geometryPosition.y <= b.w ) {
      reflectedLight.indirectDiffuse += uRoomLight.rgb * diffuseColor.rgb;
      break;
    }
  }
}
if ( uPartGlow.x > 0.0 && max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) > 1.02 ) {
  totalEmissiveRadiance += diffuseColor.rgb * uPartGlow.x;
}
#endif
`;

let patched = false;

/**
 * Patches three's Lambert shader once (idempotent): the uniforms' declarations, their shared values on the Lambert
 * material's uniforms (cloned into each program by reference), and the light and glow after the scene's lights.
 */
export function patchRoomLight(): void {
  if (patched) return;
  patched = true;
  THREE.ShaderChunk.lights_pars_begin += PARS;
  THREE.ShaderChunk.lights_fragment_end += END;
  const u = THREE.ShaderLib.lambert.uniforms as Record<string, THREE.IUniform>;
  u.uRoomLight = { value: LIGHT };
  u.uRoomBoxes = { value: BOXES };
  u.uPartGlow = { value: GLOW };
}

/** Whether the patch is in (for tests). */
export function roomLightPatched(): boolean {
  return patched;
}

/**
 * The boxes the shader takes: all of them up to ROOM_LIGHT_MAX, else the ROOM_LIGHT_MAX whose middles are nearest the
 * focus. Writes x0, y0, x1, y1 per box into `out` and answers how many. Pure but for `out`.
 */
export function nearestRoomBoxes(
  boxes: readonly Box[],
  focus: { x: number; y: number },
  out: Float32Array,
  max = ROOM_LIGHT_MAX,
): number {
  let pick: readonly Box[] = boxes;
  if (boxes.length > max) {
    const d = (b: Box) => Math.hypot((b.x0 + b.x1) / 2 - focus.x, (b.y0 + b.y1) / 2 - focus.y);
    pick = boxes
      .map((b) => ({ b, d: d(b) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, max)
      .map((e) => e.b);
  }
  const n = Math.min(pick.length, max);
  for (let i = 0; i < n; i++) {
    const b = pick[i]!;
    out[i * 4] = b.x0;
    out[i * 4 + 1] = b.y0;
    out[i * 4 + 2] = b.x1;
    out[i * 4 + 3] = b.y1;
  }
  return n;
}

const colour = new THREE.Color();

/** The room light's state: which boxes it lights, and how much night it is. */
export class RoomLight {
  private boxes: readonly Box[] = [];
  private count = 0;
  private night = 0;
  private glow = 0;
  /** The focus cell the nearest boxes were picked round, when a board has more than the shader holds. */
  private cell = '';

  setRooms(boxes: readonly Box[], focus: { x: number; y: number } = { x: 0, y: 0 }): void {
    this.boxes = boxes;
    this.cell = '';
    this.pick(focus);
  }

  /** Called each frame: re-picks the nearest boxes only when the focus moves into another 512 px cell. */
  follow(focus: { x: number; y: number }): void {
    if (this.boxes.length <= ROOM_LIGHT_MAX) return;
    const cell = `${Math.floor(focus.x / 512)},${Math.floor(focus.y / 512)}`;
    if (cell !== this.cell) this.pick(focus, cell);
  }

  private pick(focus: { x: number; y: number }, cell = ''): void {
    this.cell = cell || `${Math.floor(focus.x / 512)},${Math.floor(focus.y / 512)}`;
    this.count = nearestRoomBoxes(this.boxes, focus, BOXES);
    this.write();
  }

  /** How much night it is (0 by day to 1) and how lit the lamps are (the look's `glow`). */
  setNight(night: number, glow: number): void {
    this.night = Math.max(0, Math.min(1, night));
    this.glow = Math.max(0, Math.min(1, glow));
    this.write();
  }

  private write(): void {
    colour.setHex(ROOM_LIGHT_COLOUR);
    const s = ROOM_LIGHT_STRENGTH * this.night;
    LIGHT[0] = colour.r * s;
    LIGHT[1] = colour.g * s;
    LIGHT[2] = colour.b * s;
    LIGHT[3] = this.night > 0.01 ? this.count : 0;
    GLOW[0] = PART_GLOW_STRENGTH * this.glow;
  }

  /** The values the shader reads now (for tests). */
  static uniforms(): { light: Float32Array; boxes: Float32Array; glow: Float32Array } {
    return { light: LIGHT, boxes: BOXES, glow: GLOW };
  }

  dispose(): void {
    this.boxes = [];
    this.count = 0;
    this.night = 0;
    this.glow = 0;
    this.write();
  }
}
