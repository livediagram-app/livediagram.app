'use client';

// Your own character through whatever stands in front of it (docs/specs/008-canvas/3d-view.md "You are never lost
// behind a piece"): walking behind a lift, a bookcase or a tall plant, a flat tinted copy of your character shows
// where it is hidden, as a game's player does, and nowhere else (the owner, 2026-11-30: the Avatar Pad on Level 2 sat
// behind a lift and hid you).
//
// Inside the one render, no extra pass: each of your character's meshes gets a twin as its child (the same geometry,
// and the same skeleton for a skinned one) drawn with a "greater" depth test and no depth write, just before your
// character itself (renderOrder). Drawn after everything else that is opaque, the twin passes only where something
// nearer has already drawn; your character, drawn next, covers its twin wherever it is itself in view, so your own
// arm behind your own body never shows through. A few draws of one character a frame.

import * as THREE from 'three';

/** The tint and strength of the twin: a deep teal, half see-through, readable on a wall, a lift or a bookcase. */
export const SILHOUETTE_COLOUR = 0x0f766e;
export const SILHOUETTE_OPACITY = 0.55;
// Drawn after the scene's opaque pieces (renderOrder 0, the floor shadows 1): the twin first, then you over it.
const TWIN_ORDER = 9;
// How far the twin is pulled toward the camera, in depth-buffer steps.
export const SILHOUETTE_OFFSET_UNITS = -20000;
const SELF_ORDER = 10;
const TWIN = 'selfSilhouette';

let shared: THREE.MeshBasicMaterial | null = null;
/** The twin's material: flat, blended, behind what is drawn. Opaque in three's sense so it sorts by renderOrder. */
export function silhouetteMaterial(): THREE.MeshBasicMaterial {
  shared ??= new THREE.MeshBasicMaterial({
    color: SILHOUETTE_COLOUR,
    opacity: SILHOUETTE_OPACITY,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    // transparent stays false, so the twin sorts with the opaque pieces by renderOrder; CustomBlending still blends.
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
    // Pulled toward the camera, so only something clearly in front shows it: a shoe dipped into a pad's top or a
    // rug's pile is not you being hidden.
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: SILHOUETTE_OFFSET_UNITS,
  });
  return shared;
}

const isTwin = (o: THREE.Object3D) => o.userData[TWIN] === true;

function twinOf(mesh: THREE.Mesh): THREE.Mesh {
  const material = silhouetteMaterial();
  const skinned = mesh as THREE.SkinnedMesh;
  let twin: THREE.Mesh;
  if (skinned.isSkinnedMesh) {
    const s = new THREE.SkinnedMesh(skinned.geometry, material);
    s.bind(skinned.skeleton, skinned.bindMatrix);
    twin = s;
  } else twin = new THREE.Mesh(mesh.geometry, material);
  twin.userData[TWIN] = true;
  twin.castShadow = false;
  twin.receiveShadow = false;
  twin.frustumCulled = false;
  twin.renderOrder = TWIN_ORDER;
  return twin;
}

/**
 * Shows `root` (a character rig) through what stands in front of it while `on`, else takes its twins off. Run each
 * frame for each character: it only adds a twin for a mesh that has none (a new look, a cup put in hand), so a still
 * character costs a walk over its own few meshes.
 */
export function showThrough(root: THREE.Object3D, on: boolean): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !isTwin(o)) meshes.push(o as THREE.Mesh);
  });
  for (const mesh of meshes) {
    const twin = mesh.children.find(isTwin) as THREE.Mesh | undefined;
    if (!on) {
      if (twin) mesh.remove(twin);
      if (mesh.renderOrder === SELF_ORDER) mesh.renderOrder = 0;
      continue;
    }
    mesh.renderOrder = SELF_ORDER;
    if (!twin) mesh.add(twinOf(mesh));
    else if (twin.geometry !== mesh.geometry) twin.geometry = mesh.geometry;
  }
}
