// The Real 3D scene's shared helpers (docs/specs/008-canvas/3d-engine.md): the device hints adaptive quality reads, which
// pieces stand in a wall, which walls run across the view at each turn, a group's fade and the meshes a builder makes.
// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element, type ShapeKind } from '@livehuddle/document';
import { buildModel } from '@/lib/real-3d/models';
import { pieceFrame } from '@/lib/real-3d/piece-frame';
import { pieceTones } from '@/lib/real-3d/piece-tones';
import {
  acrossFor,
  buildGroup,
  deviceHints,
  disposeFades,
  emptySceneState,
  fadeGroup,
  standsInWall,
} from './real3d-scene-kit';
import { MeshBuilder } from '@/lib/real-3d/mesh-builder';
import { wallpaperMaterial } from './wallpaper-materials';

afterEach(() => vi.unstubAllGlobals());

const mats = () => ({
  solid: new THREE.MeshStandardMaterial(),
  glass: new THREE.MeshStandardMaterial(),
  line: new THREE.LineBasicMaterial(),
});

const model = (kind: ShapeKind) => {
  const el = { ...createShape(kind, 0, 0), id: kind };
  return buildModel(kind, {
    f: pieceFrame(el),
    t: pieceTones(null, '#e6e9ee', '#334155'),
    seats: [],
  });
};

describe('deviceHints', () => {
  it('reads the GPU, cores, memory and a coarse pointer', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const gl = {
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 7 }),
      getParameter: (p: number) => (p === 7 ? 'Test GPU' : null),
    };
    const hints = deviceHints({ getContext: () => gl } as unknown as THREE.WebGLRenderer);
    expect(hints.gpu).toBe('Test GPU');
    expect(hints.mobile).toBe(true);
  });

  it('has no GPU without a renderer, or when reading it throws', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(deviceHints(undefined).gpu).toBeNull();
    const throwing = {
      getContext: () => {
        throw new Error('lost');
      },
    } as unknown as THREE.WebGLRenderer;
    expect(deviceHints(throwing).gpu).toBeNull();
    expect(deviceHints(undefined).mobile).toBe(false);
  });
});

describe('standsInWall', () => {
  it('holds a wall-mounted piece and a wall piece, never a standing one or a non-shape', () => {
    expect(standsInWall({ ...createShape('desk', 0, 0), id: 'd' })).toBe(false);
    expect(standsInWall({ ...createShape('door', 0, 0), id: 'w' })).toBe(true);
    expect(standsInWall({ id: 't', type: 'text' } as unknown as Element)).toBe(false);
  });
});

describe('acrossFor', () => {
  const walls = [
    { id: 'h', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
    { id: 'v', a: { x: 0, y: 0 }, b: { x: 0, y: 100 } },
  ];

  it('answers the walls across the view for a turn, the same set for turns of one parity', () => {
    const even = acrossFor(walls, 0);
    const odd = acrossFor(walls, 1);
    expect(acrossFor(walls, 2)).toBe(even);
    expect(acrossFor(walls, -1)).toBe(odd);
    expect([...even, ...odd].toSorted()).toEqual(['h', 'v']);
  });

  // 3d-view.md "Everything turns together": a right-drag leaves the turn between quarters; its nearest quarter's set,
  // never undefined (which threw in the frame loop and froze the scene while the floor turned).
  it('takes a free turn between quarters to its nearest quarter', () => {
    const even = acrossFor(walls, 0);
    const odd = acrossFor(walls, 1);
    expect(acrossFor(walls, 0.3)).toBe(even);
    expect(acrossFor(walls, 0.6)).toBe(odd);
    expect(acrossFor(walls, -0.7)).toBe(odd);
    expect(acrossFor(walls, 2.45)).toBe(even);
  });
});

describe('fadeGroup', () => {
  it('fades through shared copies of the materials, one a step, and back to its own', () => {
    const shared = new THREE.MeshBasicMaterial();
    const glass = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BufferGeometry(), shared));
    group.add(new THREE.Mesh(new THREE.BufferGeometry(), shared));
    group.add(new THREE.Mesh(new THREE.BufferGeometry(), glass));
    group.add(new THREE.Object3D());
    fadeGroup(group, 1);
    expect(group.userData.ownMats).toBeUndefined();
    fadeGroup(group, 0.5);
    const [a, b, c] = group.children as THREE.Mesh[];
    expect(a!.material).not.toBe(shared);
    expect(a!.material).toBe(b!.material);
    const faded = a!.material as THREE.Material;
    expect(faded.opacity).toBeCloseTo(0.5);
    expect(faded.transparent).toBe(true);
    expect(faded.depthWrite).toBe(false);
    // See-through glass fades from its own opacity.
    expect((c!.material as THREE.Material).opacity).toBeCloseTo(0.25);
    // Another wall at the same step shares the same copy: no new material.
    const other = new THREE.Group();
    other.add(new THREE.Mesh(new THREE.BufferGeometry(), shared));
    fadeGroup(other, 0.5 + 0.01);
    expect((other.children[0] as THREE.Mesh).material).toBe(faded);
    fadeGroup(group, 1);
    expect(a!.material).toBe(shared);
    expect(c!.material).toBe(glass);
    fadeGroup(group, 0.2);
    disposeFades(group);
    expect(a!.material).toBe(shared);
    disposeFades(new THREE.Group());
  });
});

describe('buildGroup', () => {
  it('makes a solid mesh, a glass mesh and the outlines a model holds', () => {
    const built = buildGroup(model('floor-lamp'), mats());
    expect(built.group.children.length).toBeGreaterThanOrEqual(2);
    const solid = built.group.children[0] as THREE.Mesh;
    expect(solid.castShadow).toBe(true);
    expect(solid.geometry.getAttribute('normal').count).toBe(
      solid.geometry.getAttribute('position').count,
    );
    expect(built.group.children.some((o) => o.renderOrder === 2)).toBe(true);
    built.dispose();
  });

  it('makes nothing for an empty builder', () => {
    const empty = { positions: [], glassPositions: [], lines: [], papers: new Map() } as never;
    expect(buildGroup(empty, mats()).group.children).toHaveLength(0);
  });

  // docs/specs/009-elements/office.md "Wall paint and wallpaper": one material per wallpaper, whatever the walls.
  it('draws a wall’s wallpaper with the wallpaper’s one shared material', () => {
    const wall = (y: number) => {
      const b = new MeshBuilder();
      b.slab({ x: 0, y }, { x: 100, y }, 8, 0, 100, 0xddd3c3);
      b.paper(
        'brick',
        [
          [0, y + 4.3, 7],
          [100, y + 4.3, 7],
          [100, y + 4.3, 100],
          [0, y + 4.3, 100],
        ],
        [0, 0, 3, 6],
        [0, 1, 0],
      );
      return buildGroup(b, mats());
    };
    const one = wall(0);
    const two = wall(200);
    const paperOf = (g: THREE.Group) =>
      g.children.find(
        (o): o is THREE.Mesh =>
          o instanceof THREE.Mesh &&
          (o.geometry as THREE.BufferGeometry).getAttribute('uv') !== undefined,
      )!;
    const a = paperOf(one.group);
    const b = paperOf(two.group);
    expect(a.geometry.getAttribute('position').count).toBe(6);
    expect(a.material).toBe(b.material);
    expect(a.material).toBe(wallpaperMaterial('brick'));
    expect((a.material as THREE.MeshLambertMaterial).map).toBeInstanceOf(THREE.DataTexture);
    expect(wallpaperMaterial('stripes')).not.toBe(a.material);
    one.dispose();
    two.dispose();
  });
});

describe('emptySceneState', () => {
  it('starts with nothing in it, and a lift that gives back a no-op', () => {
    const s = emptySceneState();
    expect(s.walls.size + s.roofs.size + s.byId.size + s.pads.length).toBe(0);
    expect(() => s.lift('x')()).not.toThrow();
    expect(() => s.doors.update([], 0, 16)).not.toThrow();
  });
});
