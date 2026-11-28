'use client';

// The Whiteboards' drawings in 3D (docs/specs/009-elements/whiteboard.md "In 3D", 3d-engine.md "A Whiteboard shows
// its drawing"): each board's marks painted (paint-board.ts) onto a canvas texture of its own, laid as a quad over the
// face its model marks (models/whiteboard.ts, scene-pieces.ts `posterPictures`). A board's texture is redrawn only
// when its marks change, at most once per BOARD_REDRAW_MS however fast they land, and never per frame; a blank board
// (and a Plan Board, never marked) shows the writing area's white, no texture held. The face is unlit, as a Screen's
// glass is, so it reads white under any light. Released when its board goes or the layer closes.

import * as THREE from 'three';
import { BOARD_H, BOARD_W, WHITEBOARD_TONES, type WhiteboardMark } from '@livehuddle/document';
import { paintBoard, type BoardContext } from '@/lib/whiteboard/paint-board';

/** The texture's size in px: legible from Walk zoom, the board's 16:10. */
export const BOARD_TEXTURE_W = 1024;
export const BOARD_TEXTURE_H = Math.round((BOARD_TEXTURE_W * BOARD_H) / BOARD_W);
/** The least time between two redraws of one board's texture. */
export const BOARD_REDRAW_MS = 250;

/** A board's face (twelve numbers: four corners) and its marks now. */
export type BoardFaceEntry = { corners: readonly number[]; marks: readonly WhiteboardMark[] };

export type BoardFaces = {
  object: THREE.Group;
  set: (entries: ReadonlyMap<string, BoardFaceEntry>) => void;
  move: (places: ReadonlyMap<string, readonly number[]>) => void;
  hide: (ids: ReadonlySet<string>) => void;
  /** How many redraws have run (for tests and the perf probe). */
  redraws: () => number;
  dispose: () => void;
};

/** What the faces need from the page: a canvas to paint and a clock to wait on (stand-ins in tests). */
export type BoardFaceHost = {
  canvas: () => { width: number; height: number; getContext: (k: '2d') => unknown } | null;
  now: () => number;
  later: (fn: () => void, ms: number) => unknown;
  cancel: (handle: unknown) => void;
};

const browserHost: BoardFaceHost = {
  canvas: () => document.createElement('canvas'),
  now: () => Date.now(),
  later: (fn, ms) => setTimeout(fn, ms),
  cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

type Held = {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  key: string;
  marks: readonly WhiteboardMark[];
  drawn: readonly WhiteboardMark[] | null;
  canvas: ReturnType<BoardFaceHost['canvas']>;
  last: number;
  timer: unknown;
};

const UVS = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);

export function createBoardFaces(host: BoardFaceHost = browserHost): BoardFaces {
  const group = new THREE.Group();
  const held = new Map<string, Held>();
  let hidden: ReadonlySet<string> = new Set();
  let count = 0;

  // A drawn board shows its texture as painted (white), a blank one the writing area's own white with no texture.
  const showIfDrawn = (id: string, h: Held) => {
    const drawn = !!h.mesh.material.map && h.drawn !== null && h.drawn.length > 0;
    h.mesh.material.color.set(drawn ? 0xffffff : WHITEBOARD_TONES.surface);
    if (!drawn && h.mesh.material.map) {
      h.mesh.material.map.dispose();
      h.mesh.material.map = null;
      h.mesh.material.needsUpdate = true;
    }
    h.mesh.visible = !hidden.has(id);
  };

  const draw = (id: string, h: Held) => {
    h.timer = null;
    if (h.drawn === h.marks) return;
    h.drawn = h.marks;
    if (h.marks.length > 0) {
      // Only a paint starts the wait: a blank board's first mark shows at once.
      h.last = host.now();
      if (!h.canvas) {
        h.canvas = host.canvas();
        if (!h.canvas) return;
        h.canvas.width = BOARD_TEXTURE_W;
        h.canvas.height = BOARD_TEXTURE_H;
      }
      const ctx = h.canvas.getContext('2d') as BoardContext | null;
      if (!ctx) return;
      paintBoard(ctx, h.marks, BOARD_TEXTURE_W, BOARD_TEXTURE_H);
      count += 1;
      let tex = h.mesh.material.map;
      if (!tex) {
        tex = new THREE.CanvasTexture(h.canvas as HTMLCanvasElement);
        // The renderer draws colours as given (Real3DLayer: no colour management), so the board's are too.
        tex.colorSpace = THREE.NoColorSpace;
        tex.anisotropy = 4;
        h.mesh.material.map = tex;
        h.mesh.material.needsUpdate = true;
      }
      tex.needsUpdate = true;
    }
    showIfDrawn(id, h);
  };

  // Redraw now when the last was long enough ago, else once when the wait is up.
  const schedule = (id: string, h: Held) => {
    if (h.drawn === h.marks || h.timer) return;
    const wait = h.last + BOARD_REDRAW_MS - host.now();
    if (wait <= 0) draw(id, h);
    else h.timer = host.later(() => held.get(id) === h && draw(id, h), wait);
  };

  const place = (h: Held, corners: readonly number[]) => {
    const key = corners.join(',');
    if (key === h.key) return;
    h.key = key;
    const geo = h.mesh.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    (pos.array as Float32Array).set(corners);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  };

  const release = (id: string, h: Held) => {
    if (h.timer) host.cancel(h.timer);
    h.mesh.material.map?.dispose();
    h.mesh.material.dispose();
    h.mesh.geometry.dispose();
    group.remove(h.mesh);
    held.delete(id);
  };

  return {
    object: group,
    set(entries) {
      for (const [id, h] of held) if (!entries.has(id)) release(id, h);
      for (const [id, entry] of entries) {
        let h = held.get(id);
        if (!h) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(UVS.slice(), 2));
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          const mat = new THREE.MeshBasicMaterial({
            color: WHITEBOARD_TONES.surface,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.visible = false;
          mesh.frustumCulled = false;
          h = {
            mesh,
            key: '',
            marks: entry.marks,
            drawn: null,
            canvas: null,
            last: -Infinity,
            timer: null,
          };
          held.set(id, h);
          group.add(mesh);
        }
        place(h, entry.corners);
        h.marks = entry.marks;
        schedule(id, h);
      }
    },
    move(places) {
      for (const [id, corners] of places) {
        const h = held.get(id);
        if (h) place(h, corners);
      }
    },
    hide(ids) {
      hidden = ids;
      for (const [id, h] of held) showIfDrawn(id, h);
    },
    redraws: () => count,
    dispose() {
      for (const [id, h] of [...held]) release(id, h);
    },
  };
}
