'use client';

// The windows the live wall screens show through (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its
// page"): a quad on each live face that writes depth and clears the canvas to clear, so the page laid under the canvas
// (useWallScreens) shows there and anything nearer the camera draws over it. One material for every window; a quad is
// moved only when its place changes, and shown only while its face shows something. Released with the layer.

import * as THREE from 'three';

export type WallWindows = {
  object: THREE.Group;
  /** Every live face's quad (twelve numbers each), as the pieces were built. */
  set: (places: ReadonlyMap<string, readonly number[]>) => void;
  /** The windows open now: the rest are shut, so the model's still shows. */
  open: (ids: ReadonlySet<string>) => void;
  dispose: () => void;
};

type Held = { mesh: THREE.Mesh; key: string };

export function createWallWindows(): WallWindows {
  const group = new THREE.Group();
  const held = new Map<string, Held>();
  let opened: ReadonlySet<string> = new Set();
  // Clear, written as is (no blending): the ink pass keeps a pixel's alpha (outline-pass.ts), so the canvas is clear
  // there, and its edge against the board's frame draws the frame's ink line round the page.
  const material = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0,
    blending: THREE.NoBlending,
    depthWrite: true,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const place = (h: Held, corners: readonly number[]) => {
    const key = corners.join(',');
    if (key === h.key) return;
    h.key = key;
    const pos = h.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    (pos.array as Float32Array).set(corners);
    pos.needsUpdate = true;
    h.mesh.geometry.computeBoundingSphere();
  };

  return {
    object: group,
    set(places) {
      for (const [id, h] of held)
        if (!places.has(id)) {
          h.mesh.geometry.dispose();
          group.remove(h.mesh);
          held.delete(id);
        }
      for (const [id, corners] of places) {
        if (corners.length !== 12) continue;
        let h = held.get(id);
        if (!h) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          const mesh = new THREE.Mesh(geo, material);
          mesh.frustumCulled = false;
          mesh.visible = opened.has(id);
          h = { mesh, key: '' };
          held.set(id, h);
          group.add(mesh);
        }
        place(h, corners);
      }
    },
    open(ids) {
      opened = ids;
      for (const [id, h] of held) h.mesh.visible = ids.has(id);
    },
    dispose() {
      for (const h of held.values()) {
        h.mesh.geometry.dispose();
        group.remove(h.mesh);
      }
      held.clear();
      material.dispose();
    },
  };
}
