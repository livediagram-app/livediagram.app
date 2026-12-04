// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { WHITEBOARD_TONES, type WhiteboardMark } from '@livehuddle/document';
import {
  BOARD_REDRAW_MS,
  BOARD_TEXTURE_H,
  BOARD_TEXTURE_W,
  createBoardFaces,
  type BoardFaceHost,
  type BoardFaces,
} from './board-faces';

vi.mock('@/lib/whiteboard/paint-board', () => ({ paintBoard: vi.fn() }));
import { paintBoard } from '@/lib/whiteboard/paint-board';

// docs/specs/009-elements/whiteboard.md "In 3D": a board's texture is redrawn only when its marks change, at most once
// per BOARD_REDRAW_MS, and a blank board holds none.

const faceMaterial = (faces: BoardFaces) =>
  (faces.object.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;

const CORNERS = [0, 0, 0, 10, 0, 0, 10, 0, 6, 0, 0, 6];
const mark = (id: string): WhiteboardMark => ({
  id,
  by: 'k',
  tool: 'pen',
  ink: 'black',
  size: 1,
  p: [1, 1, 2, 2],
});

function host() {
  let t = 0;
  const waits: { fn: () => void; ms: number }[] = [];
  const canvases: { width: number; height: number }[] = [];
  const h: BoardFaceHost = {
    canvas: () => {
      const c = { width: 0, height: 0, getContext: () => ({}) };
      canvases.push(c);
      return c;
    },
    now: () => t,
    later: (fn, ms) => {
      const w = { fn, ms };
      waits.push(w);
      return w;
    },
    cancel: (w) => waits.splice(waits.indexOf(w as never), 1),
  };
  return { h, waits, canvases, at: (ms: number) => (t = ms) };
}

describe('the Whiteboards in 3D', () => {
  it('holds no texture for a blank board and draws one when its first mark lands', () => {
    const { h, canvases } = host();
    const faces = createBoardFaces(h);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [] }]]));
    expect(canvases).toHaveLength(0);
    // A blank board (or a Plan Board) shows the writing area's white, unlit, with no texture.
    expect(faces.object.children[0]!.visible).toBe(true);
    expect(faceMaterial(faces).map).toBeNull();
    expect(faceMaterial(faces).color.getHex()).toBe(
      new THREE.Color(WHITEBOARD_TONES.surface).getHex(),
    );
    faces.set(new Map([['wb', { corners: CORNERS, marks: [mark('a')] }]]));
    expect(canvases[0]).toMatchObject({ width: BOARD_TEXTURE_W, height: BOARD_TEXTURE_H });
    expect(faces.redraws()).toBe(1);
    expect(faces.object.children[0]!.visible).toBe(true);
    expect(faceMaterial(faces).map).not.toBeNull();
    expect(faceMaterial(faces).color.getHex()).toBe(0xffffff);
  });

  it('draws the face unlit, so it reads white under any light, as a Screen’s glass does', () => {
    const faces = createBoardFaces(host().h);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [] }]]));
    expect(faceMaterial(faces)).toBeInstanceOf(THREE.MeshBasicMaterial);
  });

  it('never redraws for the same marks, and redraws a fast run once the wait is up', () => {
    const { h, waits, at } = host();
    const faces = createBoardFaces(h);
    const one = [mark('a')];
    faces.set(new Map([['wb', { corners: CORNERS, marks: one }]]));
    faces.set(new Map([['wb', { corners: CORNERS, marks: one }]]));
    expect(faces.redraws()).toBe(1);
    at(50);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [...one, mark('b')] }]]));
    faces.set(new Map([['wb', { corners: CORNERS, marks: [...one, mark('b'), mark('c')] }]]));
    expect(faces.redraws()).toBe(1);
    expect(waits).toHaveLength(1);
    expect(waits[0]!.ms).toBe(BOARD_REDRAW_MS - 50);
    at(BOARD_REDRAW_MS);
    waits[0]!.fn();
    expect(faces.redraws()).toBe(2);
    expect(vi.mocked(paintBoard).mock.calls.at(-1)![1]).toHaveLength(3);
  });

  it('hides a board on a cut-down wall and releases a board that goes', () => {
    const { h, waits, at } = host();
    const faces = createBoardFaces(h);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [mark('a')] }]]));
    faces.hide(new Set(['wb']));
    expect(faces.object.children[0]!.visible).toBe(false);
    faces.hide(new Set());
    expect(faces.object.children[0]!.visible).toBe(true);
    at(10);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [mark('b')] }]]));
    expect(waits).toHaveLength(1);
    faces.set(new Map());
    expect(faces.object.children).toHaveLength(0);
    expect(waits).toHaveLength(0);
  });

  it('moves a carried board and clears its texture when the board is cleared', () => {
    const { h, at } = host();
    const faces = createBoardFaces(h);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [mark('a')] }]]));
    faces.move(new Map([['wb', CORNERS.map((v, i) => (i % 3 === 0 ? v + 5 : v))]]));
    const pos = (
      faces.object.children[0] as unknown as {
        geometry: { getAttribute: (k: string) => { array: Float32Array } };
      }
    ).geometry.getAttribute('position').array;
    expect(pos[0]).toBe(5);
    at(BOARD_REDRAW_MS * 2);
    faces.set(new Map([['wb', { corners: CORNERS, marks: [] }]]));
    expect(faces.object.children[0]!.visible).toBe(true);
    expect(faceMaterial(faces).map).toBeNull();
    faces.dispose();
    expect(faces.object.children).toHaveLength(0);
  });

  it('shows a blank Whiteboard the Draw Here its flat face shows, one texture shared by every blank board', () => {
    const { h, canvases } = host();
    const fillText = vi.fn();
    h.canvas = () => {
      const c = { width: 0, height: 0, getContext: () => ({ fillText, fillRect: () => {} }) };
      canvases.push(c);
      return c;
    };
    const faces = createBoardFaces(h);
    faces.set(
      new Map([
        ['a', { corners: CORNERS, marks: [], hint: true }],
        ['b', { corners: CORNERS, marks: [], hint: true }],
        // A Plan Board's face never says Draw Here.
        ['plan', { corners: CORNERS, marks: [] }],
      ]),
    );
    const [a, b, plan] = faces.object.children as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshBasicMaterial
    >[];
    expect(fillText).toHaveBeenCalledTimes(1);
    expect(fillText.mock.calls[0]![0]).toBe('Draw Here');
    expect(canvases).toHaveLength(1);
    expect(a!.material.map).not.toBeNull();
    expect(b!.material.map).toBe(a!.material.map);
    expect(a!.material.color.getHex()).toBe(0xffffff);
    expect(plan!.material.map).toBeNull();
    // Its first mark swaps the hint for its own drawing; cleared, the hint comes back.
    faces.set(new Map([['a', { corners: CORNERS, marks: [mark('x')], hint: true }]]));
    const own = faces.object.children[0] as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshBasicMaterial
    >;
    expect(own.material.map).not.toBe(b!.material.map);
    expect(own.material.map).not.toBeNull();
  });
});
