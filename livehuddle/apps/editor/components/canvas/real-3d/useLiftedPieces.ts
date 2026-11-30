// The pieces a gesture changes, drawn on their own over the frozen geometry they are lifted out of (docs/specs/008-canvas/
// 3d-view.md "Dragging is smooth"), so a tick costs those pieces, not the whole scene. Pieces that are only moved (a
// piece or a selection dragged, a room and what it carries) are built once, where they started, and slid by the move
// each tick; a resize, a turn or a restyle builds them as they are. What was lifted goes back as the gesture ends (the
// geometry is then rebuilt from the board as it now is).

import { useEffect, useRef, type RefObject } from 'react';
import { mountsOnWall, type Element } from '@livehuddle/document';
import { modelled, piecesMesh } from '@/lib/real-3d/scene-pieces';
import { onLawn } from '@/lib/real-3d/scene-grass';
import type { PieceBounds } from '@/lib/real-3d/piece-pick';
import {
  restoreLiftedBounds,
  sharedShift,
  shiftBounds,
  shiftCorners,
  type Shift,
} from '@/lib/real-3d/lift-shift';
import { contactShadows } from './contact-shadows';
import { buildGroup, type SceneState } from './real3d-scene-kit';
import type { IdleScreens } from './idle-screens';
import type { Real3DEngine } from './useReal3DEngine';

type Posters = {
  move(places: ReadonlyMap<string, readonly number[]>): void;
  restore(ids: Iterable<string>): void;
};

type Lifted = {
  /** The pieces built, by id in order, and the board they were built from. */
  key: string;
  /** Built where they started (a slide), or as they were (a rebuild each tick). */
  slides: boolean;
  built: ReturnType<typeof piecesMesh>;
  root: ReturnType<typeof buildGroup>;
  dispose: () => void;
};

export function useLiftedPieces(
  engineRef: RefObject<Real3DEngine | null>,
  staticRef: RefObject<SceneState>,
  frozen: readonly Element[] | null,
  elements: readonly Element[],
  posters: Posters,
  idleRef: RefObject<IdleScreens | null>,
  idlePlaces: RefObject<ReadonlyMap<string, readonly number[]>>,
  markSelection: RefObject<() => void>,
): void {
  const liftedRef = useRef(new Map<string, () => void>());
  const current = useRef<Lifted | null>(null);
  // Each lifted piece's bounds as the frozen geometry had them, put back as the gesture ends, and the bounds placed
  // over them, so the end can tell whether the geometry was rebuilt (with the pieces' new bounds) in the meantime.
  const savedBounds = useRef(new Map<string, PieceBounds | undefined>());
  const placedBounds = useRef(new Map<string, PieceBounds>());
  useEffect(() => {
    const e = engineRef.current;
    if (!e || !frozen) return;
    const before = new Map(frozen.map((el) => [el.id, el] as const));
    const changed = elements.filter((el) => before.get(el.id) !== el && modelled(el));
    if (!changed.length) {
      current.current?.dispose();
      current.current = null;
      return;
    }
    const st = staticRef.current;
    for (const el of changed)
      if (!liftedRef.current.has(el.id)) liftedRef.current.set(el.id, st.lift(el.id));
    // A wall piece is never slid: it hangs on whichever wall face it is snapped to, and its box's move is not its
    // model's (a Clock on a back wall moved 40px up the plan while its face stayed put, so the slid copy went behind
    // the wall, out of sight until the drop; the owner, 2026-11-30). One is built where it is each frame instead.
    const shift = changed.some((el) => el.type === 'shape' && mountsOnWall(el.shape, el.variant))
      ? null
      : sharedShift(changed, before);
    const key = changed.map((el) => el.id).join('|');
    let held = current.current;
    // Only moved, the same pieces as last tick, already built where they started: slide them.
    if (!(shift && held?.slides && held.key === key)) {
      held?.dispose();
      const pieces = shift ? changed.map((el) => before.get(el.id)!) : changed;
      held = current.current = build(e, pieces, shift ? frozen : elements, key, !!shift);
    }
    place(
      held,
      shift ?? { dx: 0, dy: 0 },
      st,
      savedBounds.current,
      placedBounds.current,
      posters,
      idleRef.current,
    );
    markSelection.current();
  }, [engineRef, staticRef, elements, frozen, posters, idleRef, markSelection]);
  // The gesture over: the lifted pieces' own drawing goes, and what was lifted goes back.
  useEffect(() => {
    if (frozen) return;
    const held = current.current;
    if (held) {
      held.dispose();
      current.current = null;
      const st = staticRef.current;
      // The gesture's end usually rebuilds the pieces from the board in the same commit (that effect runs first).
      restoreLiftedBounds(st.boundsById, savedBounds.current, placedBounds.current);
      posters.restore(held.built.posterPictures.keys());
      const back = new Map<string, readonly number[]>();
      for (const id of held.built.screenFaces.keys()) {
        const c = idlePlaces.current.get(id);
        if (c) back.set(id, c);
      }
      idleRef.current?.move(back);
    }
    savedBounds.current.clear();
    placedBounds.current.clear();
    for (const back of liftedRef.current.values()) back();
    liftedRef.current.clear();
    if (held) markSelection.current();
  }, [frozen, staticRef, posters, idleRef, idlePlaces, markSelection]);
  // Unmounted mid-gesture: free what was built.
  useEffect(
    () => () => {
      current.current?.dispose();
      current.current = null;
    },
    [],
  );
}

// The changed pieces' own geometry and contact shadows, added to the scene.
function build(
  e: Real3DEngine,
  pieces: readonly Element[],
  board: readonly Element[],
  key: string,
  slides: boolean,
): Lifted {
  // The board for the walls too: a wall piece (a Room Sign, a Poster) hangs on the wall it is dragged along, and built
  // against itself alone it found no wall and stood out of sight until the drop (QA 2026-11-30).
  const built = piecesMesh(pieces, board, board);
  const root = buildGroup(built, e.mats);
  const kinds = new Map(pieces.map((el) => [el.id, el.type === 'shape' ? el.shape : ''] as const));
  const grounding = contactShadows(
    built.bounds,
    (x, y) => onLawn(board, x, y),
    (id) => kinds.get(id),
  );
  root.group.add(grounding.object);
  e.scene.add(root.group);
  return {
    key,
    slides,
    built,
    root,
    dispose: () => {
      e.scene.remove(root.group);
      root.dispose();
      grounding.dispose();
    },
  };
}

// Puts the lifted pieces where the gesture has them: the group slid by `shift` (none for a rebuild), their pick bounds,
// posters' pictures and screens' faces with them.
function place(
  held: Lifted,
  shift: Shift,
  st: SceneState,
  saved: Map<string, PieceBounds | undefined>,
  placed: Map<string, PieceBounds>,
  posters: Posters,
  idle: IdleScreens | null,
): void {
  held.root.group.position.set(shift.dx, shift.dy, 0);
  const moved = shift.dx !== 0 || shift.dy !== 0;
  for (const b of held.built.bounds) {
    if (!saved.has(b.id)) saved.set(b.id, st.boundsById.get(b.id));
    const now = moved ? shiftBounds(b, shift) : b;
    st.boundsById.set(b.id, now);
    placed.set(b.id, now);
  }
  // A Poster's picture and a Screen's face ride with their piece.
  posters.move(moved ? shiftCorners(held.built.posterPictures, shift) : held.built.posterPictures);
  idle?.move(moved ? shiftCorners(held.built.screenFaces, shift) : held.built.screenFaces);
}
