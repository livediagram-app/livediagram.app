// @vitest-environment jsdom
// docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page": each slot laid on its face's quad, the
// scene's window opened only where a slot shows something, nothing written on a still frame, and a face whose wall is
// cut away or whose piece is dragged showing its still.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createShape, type Element } from '@livehuddle/document';
import { wallScreenHost } from '@/lib/real-3d/wall-screens';
import { createWallWindows } from './wall-windows';
import { draggedIds, useWallScreens, wallScreenFaces, wallScreenLayerRef } from './useWallScreens';
import type { Real3DEngine } from './useReal3DEngine';

// A place 100 wide and 50 tall facing +y, and a camera whose clip space is the scene's x and z.
const PLACE = [0, 10, 0, 100, 10, 0, 100, 10, 50, 0, 10, 50];
const CLIP = [1 / 100, 0, 0, 0, 0, 0, 0, 0, 0, 1 / 100, 0, 0, -0.5, -0.25, 0, 1];
const NONE = new Map<string, unknown>();

afterEach(() => {
  cleanup();
  act(() => wallScreenHost.set(null));
});

function slot(id: string, show: boolean): HTMLDivElement {
  const node = document.createElement('div');
  node.setAttribute('data-wall-screen', id);
  node.setAttribute('data-wall-screen-width', '800');
  if (show) node.setAttribute('data-wall-show', '');
  return node;
}

function setUp(frozen: Element[] | null = null, elements: Element[] = []) {
  const scene = new THREE.Scene();
  const engineRef = { current: { scene } as unknown as Real3DEngine };
  const hook = renderHook(({ f, els }) => useWallScreens(engineRef, f, els), {
    initialProps: { f: frozen, els: elements },
  });
  const layer = document.createElement('div');
  act(() => wallScreenLayerRef(layer));
  const windows = scene.children[0]!;
  return { hook, layer, windows, scene };
}

describe('wallScreenFaces', () => {
  it('takes every Screen glass and only the Plan Boards among the pictures', () => {
    const plan = { ...createShape('plan-board', 0, 0), id: 'pb' };
    const poster = { ...createShape('poster', 0, 0), id: 'po' };
    const byId = new Map<string, Element>([
      ['pb', plan],
      ['po', poster],
    ]);
    const faces = wallScreenFaces(
      new Map([['s1', PLACE]]),
      new Map([
        ['pb', PLACE],
        ['po', PLACE],
        ['x', [1, 2]],
      ]),
      byId,
    );
    expect([...faces.keys()].sort()).toEqual(['pb', 's1']);
    expect(wallScreenFaces(new Map([['bad', [0]]]), new Map(), byId).size).toBe(0);
    byId.set('x', plan);
    expect(wallScreenFaces(new Map(), new Map([['x', [1, 2]]]), byId).size).toBe(0);
  });
});

describe('draggedIds', () => {
  it('names the pieces a gesture carries, none without one', () => {
    const a = { ...createShape('desk', 0, 0), id: 'a' };
    const b = { ...createShape('desk', 0, 0), id: 'b' };
    const frozen = [a, b];
    expect(draggedIds(null, frozen).size).toBe(0);
    expect([...draggedIds(frozen, [a, { ...b, x: 5 }])]).toEqual(['b']);
    // The board it started on is indexed once and kept.
    expect([...draggedIds(frozen, [{ ...a, x: 1 }, b])]).toEqual(['a']);
  });
});

describe('useWallScreens', () => {
  it('publishes its layer for the faces, and takes it back', () => {
    const { layer } = setUp();
    expect(wallScreenHost.get()).toBe(layer);
    act(() => wallScreenLayerRef(null));
    expect(wallScreenHost.get()).toBeNull();
  });

  it('lays a showing slot on its face and opens its window; writes nothing on a still frame', () => {
    const { hook, layer, windows } = setUp();
    const s = slot('s1', true);
    const hidden = slot('s2', false);
    layer.append(s, hidden, document.createElement('span'));
    act(() =>
      hook.result.current.place(
        new Map([
          ['s1', PLACE],
          ['s2', PLACE],
        ]),
        new Map(),
        new Map(),
      ),
    );
    hook.result.current.update(CLIP, 200, 100, NONE, true);
    expect(s.style.visibility).toBe('visible');
    expect(s.style.transform).toMatch(/^matrix3d\(/);
    expect(s.style.height).toBe(`${Math.round(800 * 0.5)}px`);
    expect(hidden.style.visibility).toBe('');
    expect(windows.children.filter((m) => m.visible)).toHaveLength(1);
    // A still frame: nothing to write.
    s.style.transform = 'none';
    hook.result.current.update(CLIP, 200, 100, NONE, true);
    expect(s.style.transform).toBe('none');
  });

  it('shows the still before the scene first draws, with its wall cut away, or while dragged', () => {
    const plan = { ...createShape('screen', 0, 0), id: 's1' };
    const { hook, layer, windows } = setUp();
    const s = slot('s1', true);
    layer.append(s);
    act(() => hook.result.current.place(new Map([['s1', PLACE]]), new Map(), new Map()));
    hook.result.current.update(CLIP, 200, 100, NONE, false);
    expect(s.style.visibility).toBe('');
    hook.result.current.update(CLIP, 200, 100, NONE, true);
    expect(s.style.visibility).toBe('visible');
    hook.result.current.update(CLIP, 200, 100, new Map([['s1', 0]]), true);
    expect(s.style.visibility).toBe('hidden');
    expect(windows.children.filter((m) => m.visible)).toHaveLength(0);
    hook.rerender({ f: [plan], els: [{ ...plan, x: 9 }] });
    hook.result.current.update(CLIP, 200, 100, NONE, true);
    expect(s.style.visibility).toBe('hidden');
  });

  it('shows the still for a face seen from behind or with no quad', () => {
    const { hook, layer } = setUp();
    const s = slot('s1', true);
    const lost = slot('gone', true);
    layer.append(s, lost);
    act(() => hook.result.current.place(new Map([['s1', PLACE]]), new Map(), new Map()));
    const mirrored = [...CLIP];
    mirrored[0] = -1 / 100;
    hook.result.current.update(mirrored, 200, 100, NONE, true);
    expect(s.style.visibility).toBe('');
    expect(lost.style.visibility).toBe('');
  });

  it('does nothing without its layer', () => {
    const scene = new THREE.Scene();
    const engineRef = { current: { scene } as unknown as Real3DEngine };
    const { result } = renderHook(() => useWallScreens(engineRef, null, []));
    expect(() => result.current.update(CLIP, 1, 1, NONE, true)).not.toThrow();
  });

  it('makes no windows without an engine, and takes its windows off the scene on unmount', () => {
    const { result } = renderHook(() => useWallScreens({ current: null }, null, []));
    expect(() => result.current.place(new Map(), new Map(), new Map())).not.toThrow();
    const { hook, scene } = setUp();
    expect(scene.children).toHaveLength(1);
    hook.unmount();
    expect(scene.children).toHaveLength(0);
  });
});

describe('createWallWindows', () => {
  it('keeps a quad per face, moved only when its place changes, shut until opened', () => {
    const w = createWallWindows();
    w.set(
      new Map([
        ['a', PLACE],
        ['bad', [1, 2]],
      ]),
    );
    expect(w.object.children).toHaveLength(1);
    const mesh = w.object.children[0] as THREE.Mesh;
    expect(mesh.visible).toBe(false);
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const version = pos.version;
    w.set(new Map([['a', PLACE]]));
    expect(pos.version).toBe(version);
    w.open(new Set(['a']));
    expect(mesh.visible).toBe(true);
    // A face added while open shows at once.
    w.set(
      new Map([
        ['a', PLACE],
        ['b', PLACE],
      ]),
    );
    w.open(new Set(['a', 'b']));
    expect(w.object.children.every((m) => m.visible)).toBe(true);
    w.set(new Map([['b', PLACE]]));
    expect(w.object.children).toHaveLength(1);
    w.dispose();
    expect(w.object.children).toHaveLength(0);
  });

  it('clears the canvas where it draws and writes depth', () => {
    const w = createWallWindows();
    w.set(new Map([['a', PLACE]]));
    const mat = (w.object.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
    expect(mat.opacity).toBe(0);
    expect(mat.blending).toBe(THREE.NoBlending);
    expect(mat.depthWrite).toBe(true);
    w.dispose();
  });
});
