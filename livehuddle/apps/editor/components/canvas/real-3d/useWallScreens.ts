'use client';

// The live wall screens in Real 3D (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page"): the layer
// under the scene's canvas the faces portal their pages into (lib/real-3d/wall-screens.ts), each slot laid onto its
// face's quad with one projective transform, and the scene's windows (wall-windows.ts) opened where a slot shows
// something. `place` takes the faces' quads each time the pieces are built; `update` runs in the frame loop, only on a
// frame that draws, and writes a slot's style only where it changed, so a still scene writes nothing and stays asleep.

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { isAppBoardShape, type Element as BoardElement } from '@livehuddle/document';
import { readSlot, wallScreenHost } from '@/lib/real-3d/wall-screens';
import {
  layoutHeight,
  projectQuad,
  quadAspect,
  quadTransform,
  wallScreenCorners,
} from '@/lib/real-3d/wall-screen-quad';
import { createWallWindows, type WallWindows } from './wall-windows';
import type { Real3DEngine } from './useReal3DEngine';

type Written = { height: string; transform: string; shown: boolean };
type Places = ReadonlyMap<string, readonly number[]>;

/** Each app board's and Screen's live quad, from the pieces' picture places (scene-pieces.ts) and the board. */
export function wallScreenFaces(
  screenFaces: Places,
  posterPictures: Places,
  byId: ReadonlyMap<string, BoardElement>,
): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const [id, corners] of screenFaces) {
    const quad = wallScreenCorners('screen', corners);
    if (quad) out.set(id, quad);
  }
  for (const [id, corners] of posterPictures) {
    const el = byId.get(id);
    if (el?.type !== 'shape' || !isAppBoardShape(el.shape)) continue;
    const quad = wallScreenCorners('board', corners);
    if (quad) out.set(id, quad);
  }
  return out;
}

const NONE: ReadonlySet<string> = new Set();
const frozenIndex = new WeakMap<readonly BoardElement[], Map<string, BoardElement>>();

/** The pieces a drag carries now: those the board it started on (`frozen`) holds otherwise than the one drawn. */
export function draggedIds(
  frozen: readonly BoardElement[] | null,
  elements: readonly BoardElement[],
): ReadonlySet<string> {
  if (!frozen) return NONE;
  // Indexed once per drag, not on each of its ticks.
  let was = frozenIndex.get(frozen);
  if (!was) {
    was = new Map(frozen.map((el) => [el.id, el] as const));
    frozenIndex.set(frozen, was);
  }
  const out = new Set<string>();
  for (const el of elements) if (was.get(el.id) !== el) out.add(el.id);
  return out;
}

/** The page of a slot the scene shows, as last written. */
type View = {
  clip: ArrayLike<number>;
  w: number;
  h: number;
  hidden: (id: string) => boolean;
  drawn: boolean;
};

/**
 * Lays each slot in the layer on its face's quad as the camera sees it, writing a style only where it changed, and
 * answers the faces it shows (null for none).
 */
export function laySlots(
  layer: HTMLElement,
  faces: Places,
  written: WeakMap<Element, Written>,
  { clip, w, h, hidden, drawn }: View,
): Set<string> | null {
  let open: Set<string> | null = null;
  for (const node of layer.children) {
    const slot = readSlot(node);
    if (!slot || !(node instanceof HTMLElement)) continue;
    const quad = faces.get(slot.id);
    const was = written.get(node) ?? { height: '', transform: '', shown: false };
    let shown = false;
    if (drawn && slot.show && quad && !hidden(slot.id)) {
      const height = layoutHeight(slot.width, quadAspect(quad));
      const points = projectQuad(clip, quad, w, h);
      const transform = points ? quadTransform(points, slot.width, height) : null;
      if (transform) {
        shown = true;
        (open ??= new Set()).add(slot.id);
        const px = `${height}px`;
        if (px !== was.height) node.style.height = px;
        if (transform !== was.transform) node.style.transform = transform;
        was.height = px;
        was.transform = transform;
      }
    }
    if (shown !== was.shown) node.style.visibility = shown ? 'visible' : 'hidden';
    was.shown = shown;
    written.set(node, was);
  }
  return open;
}

/** Publishes the layer the faces portal into while it is in the page, so the faces draw flat without it. */
export function wallScreenLayerRef(node: HTMLDivElement | null): void {
  wallScreenHost.set(node);
}

/**
 * `frozen` is the board a gesture started on (null while none runs) and `elements` the board drawn now: a face whose
 * piece the gesture carries shows its still until it lands, as the pieces are rebuilt.
 */
export function useWallScreens(
  engineRef: RefObject<Real3DEngine | null>,
  frozen: readonly BoardElement[] | null,
  elements: readonly BoardElement[],
) {
  const faces = useRef<Places>(new Map());
  const windows = useRef<WallWindows | null>(null);
  const written = useRef(new WeakMap<Element, Written>());
  const openKey = useRef('');
  const dragged = useRef<ReadonlySet<string>>(NONE);
  useEffect(() => {
    dragged.current = draggedIds(frozen, elements);
  }, [frozen, elements]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const made = createWallWindows();
    e.scene.add(made.object);
    made.set(faces.current);
    windows.current = made;
    return () => {
      e.scene.remove(made.object);
      made.dispose();
      if (windows.current === made) windows.current = null;
      openKey.current = '';
    };
  }, [engineRef]);

  return useMemo(
    () => ({
      /** The faces' quads, from the pieces' picture places each time the pieces are built. */
      place(screenFaces: Places, posterPictures: Places, byId: ReadonlyMap<string, BoardElement>) {
        const next = wallScreenFaces(screenFaces, posterPictures, byId);
        faces.current = next;
        windows.current?.set(next);
      },
      /**
       * Lays each slot on its quad as this frame's camera sees it (`clip`, the view `w` by `h`), and opens the windows
       * of those showing. A face whose wall is cut away (`held`, the pieces hidden with their walls) or whose piece is
       * being dragged, and every face before the scene has first drawn (`drawn` false), shows its still.
       */
      update(
        clip: ArrayLike<number>,
        w: number,
        h: number,
        held: ReadonlyMap<string, unknown>,
        drawn: boolean,
      ) {
        const layer = wallScreenHost.get();
        if (!layer) return;
        const hidden = (id: string) => held.has(id) || dragged.current.has(id);
        const open = laySlots(layer, faces.current, written.current, { clip, w, h, hidden, drawn });
        const key = open ? [...open].sort().join(',') : '';
        if (key !== openKey.current) {
          openKey.current = key;
          windows.current?.open(open ?? NONE);
        }
      },
    }),
    [],
  );
}
