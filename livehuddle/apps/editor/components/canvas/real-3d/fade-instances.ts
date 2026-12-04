'use client';

// One instanced mesh of a mover (docs/specs/009-elements/water-and-transport.md "Performance"): every glint, leaf,
// carriage or bus of a kind on the tab in one draw, each instance placed by its middle, its heading and its size,
// tinted by its own colour where the geometry's `tint` says, and faded as the Road's cars are, by an ordered dissolve
// on its pixels (and on its shadow when it casts one), so it stays opaque to the depth and ink passes. Written in
// place each frame: nothing is allocated per instance or per frame.

import * as THREE from 'three';
import type { MoverGeometry } from '@/lib/real-3d/models/transport-movers';
import { litMaterial } from './scene-look';

const DISSOLVE = /* glsl */ `
  {
    ivec2 cell = ivec2( mod( gl_FragCoord.xy, 4.0 ) );
    const float BAYER[16] = float[16]( 0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0 );
    if ( vFade < ( BAYER[ cell.x + cell.y * 4 ] + 0.5 ) / 16.0 ) discard;
  }`;

function fadeMaterial(): THREE.MeshLambertMaterial {
  const m = litMaterial();
  const own = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    own(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 moverColour;\nattribute float moverFade;\nattribute float tint;\nvarying float vFade;',
      )
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb *= mix( vec3( 1.0 ), moverColour, tint );\nvFade = moverFade;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${DISSOLVE}`,
      );
  };
  m.customProgramCacheKey = () => 'fade-instances';
  return m;
}

function fadeDepthMaterial(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float moverFade;\nvarying float vFade;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = moverFade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${DISSOLVE}`,
      );
  };
  m.customProgramCacheKey = () => 'fade-instances-depth';
  return m;
}

export class FadeInstances {
  readonly mesh: THREE.InstancedMesh;
  readonly capacity: number;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly depth: THREE.MeshDepthMaterial | null;
  private readonly colour: THREE.InstancedBufferAttribute;
  private readonly fade: THREE.InstancedBufferAttribute;
  private readonly m: Float32Array;
  private readonly c: Float32Array;
  private readonly f: Float32Array;
  /** How many are written this frame, and how many were drawn last frame. */
  n = 0;
  private shown = 0;

  constructor(scene: THREE.Scene, shape: MoverGeometry, capacity: number, shadows: boolean) {
    this.capacity = capacity;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(shape.positions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(shape.colours, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(shape.normals, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(shape.tint, 1));
    this.colour = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.colour.setUsage(THREE.DynamicDrawUsage);
    this.fade.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('moverColour', this.colour);
    g.setAttribute('moverFade', this.fade);
    this.geometry = g;
    this.material = fadeMaterial();
    this.depth = shadows ? fadeDepthMaterial() : null;
    this.mesh = new THREE.InstancedMesh(g, this.material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (this.depth) this.mesh.customDepthMaterial = this.depth;
    this.mesh.castShadow = shadows;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.m = this.mesh.instanceMatrix.array as Float32Array;
    this.c = this.colour.array as Float32Array;
    this.f = this.fade.array as Float32Array;
    scene.add(this.mesh);
  }

  /** Starts a frame's writing. */
  begin(): void {
    this.n = 0;
  }

  /**
   * One instance: its middle at (x, y, z), its +y along (ax, ay) on the floor, scaled sx across, sy along and sz up,
   * its colour (0xrrggbb) and fade. Past the capacity it is left out.
   */
  put(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    sx: number,
    sy: number,
    sz: number,
    colour: number,
    fade: number,
  ): void {
    if (this.n >= this.capacity || fade <= 0) return;
    const i = this.n;
    const o = i * 16;
    const m = this.m;
    // Its x axis (ay, -ax), its y axis (ax, ay), each scaled; z up.
    m[o] = ay * sx;
    m[o + 1] = -ax * sx;
    m[o + 2] = 0;
    m[o + 3] = 0;
    m[o + 4] = ax * sy;
    m[o + 5] = ay * sy;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = 0;
    m[o + 9] = 0;
    m[o + 10] = sz;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
    this.c[i * 3] = ((colour >> 16) & 255) / 255;
    this.c[i * 3 + 1] = ((colour >> 8) & 255) / 255;
    this.c[i * 3 + 2] = (colour & 255) / 255;
    this.f[i] = fade > 1 ? 1 : fade;
    this.n = i + 1;
  }

  /** Ends a frame's writing: uploads what changed. Returns how many it drew. */
  end(): number {
    if (this.n > 0 || this.shown > 0) {
      this.mesh.count = this.n;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.colour.needsUpdate = true;
      this.fade.needsUpdate = true;
    }
    this.shown = this.n;
    return this.n;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.depth?.dispose();
  }
}
