// A selected part's glow (docs/specs/032-model/model-pages.md "Selecting parts"): a brand-tinted skin over the part,
// flaring bright the moment it is selected and settling to a soft tint while it stays selected, so which part was
// picked is never in doubt. With reduced motion it is the soft tint at once.
import { AdditiveBlending, Mesh, MeshBasicMaterial, type BufferGeometry } from 'three';

// The tint a selected part keeps, and the flare it starts from.
export const GLOW_REST = 0.16;
export const GLOW_FLARE = 0.7;
// How long the flare takes to settle, ms.
export const GLOW_MS = 1100;

/** The glow's opacity `t` ms after selection: the flare easing out to the rest tint. */
export function glowAt(t: number): number {
  if (t >= GLOW_MS) return GLOW_REST;
  const k = 1 - Math.max(0, t) / GLOW_MS;
  return GLOW_REST + (GLOW_FLARE - GLOW_REST) * k * k;
}

/** The glow skin for a unit's geometry, drawn over it (never picked, never casting a shadow). */
export function glowMesh(geometry: BufferGeometry, colour: number | string, opacity: number): Mesh {
  const m = new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  m.raycast = () => {};
  m.renderOrder = 2;
  m.userData.glow = true;
  return m;
}

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
