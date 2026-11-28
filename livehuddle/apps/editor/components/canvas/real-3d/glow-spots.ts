'use client';

// The drawn light of lamps and ceiling lights (docs/specs/008-canvas/sky-and-weather.md "After dark the lights come
// on"): soft round spots, added onto what is under them (additive), so a pool brightens the night floor and a halo
// brightens the air round a lantern, instead of painting a flat disc over them. One instanced quad per layer; a spot
// whose `flicker` is not 0 (a candle, a torch) flickers by its phase from one shared time uniform, set only while
// something flickers; reduced motion holds the time, so it is steady. Nothing here is a light in the scene.

import * as THREE from 'three';

/** The flicker's clock, in seconds, shared by every glow material. */
export const FLICKER_TIME = { value: 0 };

/** One spot: its middle and height, its radius, and its flicker phase (0 is steady). */
export type GlowSpot = { x: number; y: number; z: number; r: number; flicker: number };

/** An additive, see-through material for a layer of spots in `colour`, flickering where its instances say. */
export function glowMaterial(map: THREE.Texture, colour: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({
    color: colour,
    map,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    // The stage's projection mirrors the floor (scene-look.ts ownNormals): a floor-flat quad is seen from its back.
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uFlickerTime = FLICKER_TIME;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aFlicker;
        uniform float uFlickerTime;
        varying float vFlicker;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Two beating waves and a slow sway, by the spot's phase: a candle's or a torch's unsteady light.
        float t = uFlickerTime + aFlicker * 37.0;
        float f = 0.5 + 0.5 * sin( t * 7.3 ) * sin( t * 3.1 + 1.7 );
        vFlicker = aFlicker > 0.0 ? 0.72 + 0.28 * f + 0.06 * sin( t * 1.3 ) : 1.0;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlicker;')
      .replace(
        '#include <alphamap_fragment>',
        '#include <alphamap_fragment>\ndiffuseColor.a *= vFlicker;',
      );
  };
  m.customProgramCacheKey = () => 'glow-spot';
  return m;
}

const M = new THREE.Matrix4();

/** A layer of spots on one quad (2 x 2, flat on the floor), each scaled by its radius; null for none. */
export function glowLayer(
  quad: THREE.BufferGeometry,
  material: THREE.Material,
  spots: readonly GlowSpot[],
): THREE.InstancedMesh | null {
  if (spots.length === 0) return null;
  const geo = quad.clone();
  const flicker = new Float32Array(spots.length);
  const mesh = new THREE.InstancedMesh(geo, material, spots.length);
  spots.forEach((s, i) => {
    mesh.setMatrixAt(i, M.makeScale(s.r, s.r, 1).setPosition(s.x, s.y, s.z));
    flicker[i] = s.flicker;
  });
  geo.setAttribute('aFlicker', new THREE.InstancedBufferAttribute(flicker, 1));
  mesh.frustumCulled = false;
  return mesh;
}

/** Whether any spot flickers. */
export function anyFlicker(spots: readonly GlowSpot[]): boolean {
  return spots.some((s) => s.flicker > 0);
}
