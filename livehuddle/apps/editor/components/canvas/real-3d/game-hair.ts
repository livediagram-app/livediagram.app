'use client';

// Real 3D's game characters' hairstyles made in code (docs/specs/008-canvas/3d-engine.md "Characters", Hair;
// lib/real-3d/hair-shapes.ts): the hair a style names, fitted to the head it goes on and carried by its Head bone, in
// the look's hair colour and the characters' own lit, two-sided material. A head whose skin stops under its hair (the
// women's) gets a skull in its skin's own material, and loses the flat forehead top that stood up through the hair.
// Built once per head and style and shared by every character wearing it.

import * as THREE from 'three';
import type { HairShape } from '@/lib/real-3d/game-look';
import { hairdo, type Mesh } from '@/lib/real-3d/hair-shapes';
import { markFigure } from './figure-mark';

type Built = {
  hair: THREE.BufferGeometry | null;
  skull: THREE.BufferGeometry | null;
  skin: THREE.BufferGeometry | null;
};

/** Each head's hairstyles, by its skin geometry and the style (a handful: the packs' heads times the styles). */
const built = new Map<string, Built>();
const hairMaterials = new Map<string, THREE.MeshLambertMaterial>();

function geometryOf(m: Mesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  g.computeVertexNormals();
  return g;
}

function build(skin: THREE.SkinnedMesh, eye: THREE.Mesh, shape: HairShape | null): Built {
  const key = `${skin.geometry.uuid}/${shape ?? 'bald'}`;
  const have = built.get(key);
  if (have) return have;
  const pos = skin.geometry.getAttribute('position');
  const positions = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    positions[i * 3] = pos.getX(i);
    positions[i * 3 + 1] = pos.getY(i);
    positions[i * 3 + 2] = pos.getZ(i);
  }
  eye.geometry.computeBoundingBox();
  const box = eye.geometry.boundingBox!;
  const index = skin.geometry.getIndex();
  const d = hairdo(shape, {
    positions,
    index: index ? Array.from({ length: index.count }, (_, i) => index.getX(i)) : null,
    eyeMin: [box.min.x, box.min.y, box.min.z],
    eyeMax: [box.max.x, box.max.y, box.max.z],
  });
  let cut: THREE.BufferGeometry | null = null;
  if (d.skinIndex) {
    // The skin's own attributes (and so its skinning), with fewer triangles.
    cut = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(skin.geometry.attributes)) cut.setAttribute(n, a);
    cut.setIndex(new THREE.BufferAttribute(d.skinIndex, 1));
  }
  const out: Built = {
    hair: d.hair ? geometryOf(d.hair) : null,
    skull: d.skull ? geometryOf(d.skull) : null,
    skin: cut,
  };
  built.set(key, out);
  return out;
}

function hairMaterial(colour: string): THREE.MeshLambertMaterial {
  let m = hairMaterials.get(colour);
  if (!m) {
    m = markFigure(new THREE.MeshLambertMaterial({ color: colour, name: 'Hair' }));
    hairMaterials.set(colour, m);
  }
  return m;
}

/**
 * Puts a hairstyle made in code (or Bald, `null`) on a head: its hair, and a skull where the skin has none, on the
 * Head bone. `skin` and `eye` are the head's Skin and Eye parts (one geometry space).
 */
export function gameHair(
  skin: THREE.SkinnedMesh,
  eye: THREE.Mesh,
  headBone: THREE.Bone,
  shape: HairShape | null,
  colour: string,
): void {
  const bone = skin.skeleton.bones.indexOf(headBone);
  if (bone < 0) return;
  const b = build(skin, eye, shape);
  if (b.skin) skin.geometry = b.skin;
  const group = new THREE.Group();
  group.name = 'hair';
  // A buzz cut is clipped to stubble: its colour a third of the way to the skin under it.
  const tone =
    shape === 'buzz'
      ? `#${new THREE.Color(colour).lerp((skin.material as THREE.MeshLambertMaterial).color, 0.3).getHexString()}`
      : colour;
  for (const [g, m] of [
    [b.skull, skin.material as THREE.Material],
    [b.hair, hairMaterial(tone)],
  ] as const) {
    if (!g) continue;
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  if (group.children.length === 0) return;
  // From the head mesh's own space into the Head bone's, as the mesh was bound to it (as the face is).
  group.matrixAutoUpdate = false;
  group.matrix.copy(skin.skeleton.boneInverses[bone]!).multiply(skin.bindMatrix);
  headBone.add(group);
}
