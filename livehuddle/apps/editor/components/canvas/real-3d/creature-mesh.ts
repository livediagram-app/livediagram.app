'use client';

// One kind of creature drawn instanced (docs/specs/008-canvas/wildlife.md "Performance"): its model built once, every
// creature of the kind one instance, posed from a pose buffer (wildlife-motion.ts POSE_STRIDE) straight into the
// instance buffers with nothing allocated per creature or per frame. Its one moving part moves in the vertex shader:
// a wing (bend +1 right, -1 left) rotates up about the body by the creature's flap and folds back along its side by
// its fold; a fish's tail or a plant's leaf (bend 0 to 1) swings across by its flap.

import * as THREE from 'three';
import type { CreatureMesh } from '@/lib/real-3d/models/wildlife';
import { POSE_STRIDE } from '@/lib/real-3d/wildlife-motion';
import { litMaterial } from './scene-look';

/** How the creature's moving part moves. */
export type CreatureMotion = 'wings' | 'swing';

/** How far a swinging part (a fish's tail, a leaf's tip) moves across at a flap of 1, canvas px. */
const SWING_PX = 3;

function creatureMaterial(motion: CreatureMotion): THREE.MeshLambertMaterial {
  const m = litMaterial();
  const own = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer);
    const move =
      motion === 'wings'
        ? `if ( bend != 0.0 ) {
            // Folded, the wing lies back along the side; then it beats up about the body's long axis.
            float side = bend;
            transformed.x *= 1.0 - 0.72 * wingPose.y;
            transformed.y -= abs( transformed.x ) * 0.9 * wingPose.y;
            float a = wingPose.x * side;
            float c = cos( a );
            float s = sin( a );
            transformed = vec3( transformed.x * c - transformed.z * s, transformed.y, transformed.x * s + transformed.z * c );
          }`
        : `transformed.x += bend * wingPose.x * ${SWING_PX.toFixed(1)};`;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float bend;\nattribute float tint;\nattribute vec2 wingPose;\nattribute vec3 creatureColour;',
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${move}`)
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb *= mix( vec3( 1.0 ), creatureColour, tint );',
      );
  };
  m.customProgramCacheKey = () => `creature-${motion}`;
  return m;
}

export class CreatureKind {
  readonly mesh: THREE.InstancedMesh;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly pose: THREE.InstancedBufferAttribute;
  private readonly colour: THREE.InstancedBufferAttribute;
  private readonly tones: Float32Array;
  private shown = 0;
  readonly cap: number;

  constructor(
    scene: THREE.Scene,
    model: CreatureMesh,
    cap: number,
    motion: CreatureMotion,
    tones: readonly number[] = [0xffffff],
    shadows = true,
  ) {
    this.cap = cap;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(model.positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(model.colours, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(model.normals, 3));
    g.setAttribute('bend', new THREE.BufferAttribute(model.bend, 1));
    g.setAttribute('tint', new THREE.BufferAttribute(model.tint, 1));
    this.pose = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    this.colour = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    this.pose.setUsage(THREE.DynamicDrawUsage);
    this.colour.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('wingPose', this.pose);
    g.setAttribute('creatureColour', this.colour);
    this.geometry = g;
    this.tones = new Float32Array(tones.length * 3);
    tones.forEach((c, i) => {
      this.tones[i * 3] = ((c >> 16) & 255) / 255;
      this.tones[i * 3 + 1] = ((c >> 8) & 255) / 255;
      this.tones[i * 3 + 2] = (c & 255) / 255;
    });
    this.material = creatureMaterial(motion);
    this.mesh = new THREE.InstancedMesh(g, this.material, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = shadows;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  /**
   * Draws `count` creatures from `poses` (POSE_STRIDE numbers each, from `from`), at `scale`, skipping any `seen`
   * says is out of view. Returns how many it drew.
   */
  draw(
    poses: Float32Array,
    from: number,
    count: number,
    scale: number,
    seen: (x: number, y: number, z: number) => boolean,
  ): number {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    const pose = this.pose.array as Float32Array;
    const col = this.colour.array as Float32Array;
    let n = 0;
    for (let i = 0; i < count && n < this.cap; i++) {
      const o = (from + i) * POSE_STRIDE;
      const x = poses[o]!;
      const y = poses[o + 1]!;
      const z = poses[o + 2]!;
      if (!seen(x, y, z)) continue;
      const h = poses[o + 3]!;
      const p = poses[o + 4]!;
      const ch = Math.cos(h) * scale;
      const sh = Math.sin(h) * scale;
      const cp = Math.cos(p);
      const sp = Math.sin(p);
      // Its nose (+y) along the heading, pitched up by p: x axis (sin h, -cos h, 0), y axis and z axis turned by p.
      const k = n * 16;
      m[k] = sh;
      m[k + 1] = -ch;
      m[k + 2] = 0;
      m[k + 3] = 0;
      m[k + 4] = ch * cp;
      m[k + 5] = sh * cp;
      m[k + 6] = sp * scale;
      m[k + 7] = 0;
      m[k + 8] = -ch * sp;
      m[k + 9] = -sh * sp;
      m[k + 10] = cp * scale;
      m[k + 11] = 0;
      m[k + 12] = x;
      m[k + 13] = y;
      m[k + 14] = z;
      m[k + 15] = 1;
      pose[n * 2] = poses[o + 5]!;
      pose[n * 2 + 1] = poses[o + 6]!;
      const tone = Math.min(this.tones.length / 3 - 1, Math.max(0, poses[o + 7]! | 0));
      col[n * 3] = this.tones[tone * 3]!;
      col[n * 3 + 1] = this.tones[tone * 3 + 1]!;
      col[n * 3 + 2] = this.tones[tone * 3 + 2]!;
      n += 1;
    }
    this.show(n);
    return n;
  }

  /** Sets how many are drawn, marking the buffers only when anything is or was. */
  show(n: number): void {
    if (n > 0 || this.shown > 0) {
      this.mesh.count = n;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.pose.needsUpdate = true;
      this.colour.needsUpdate = true;
    }
    this.shown = n;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
