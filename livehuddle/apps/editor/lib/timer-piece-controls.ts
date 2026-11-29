'use client';

// What the Timer and Stopwatch faces need from the editor (docs/specs/009-elements/timer-and-stopwatch.md "The
// controls"): whether this session may run them (`can.takePart`), and the delta path a press goes through. A tiny
// module store the editor host writes once (`useTimerPieceControls`), so the faces on the canvas never read the
// editor's context and never re-render with it: a face subscribes to one boolean, and a press reads the sender at the
// moment it is made.

import { useEffect, useSyncExternalStore } from 'react';
import type { ElementDelta, PieceTimer, PlayAct } from '@livehuddle/document';

type Send = (elementId: string, delta: ElementDelta) => void;

let takePart = false;
let edits = false;
let send: Send | null = null;
const listeners = new Set<() => void>();

/** Write the session's controls (the editor host, and tests); null when no editor is mounted. */
export function setTimerPieceControls(
  next: { takePart: boolean; send: Send; edits?: boolean } | null,
): void {
  const nextTakePart = next?.takePart ?? false;
  const nextEdits = (next?.edits ?? false) && nextTakePart;
  send = next?.send ?? null;
  if (nextTakePart === takePart && nextEdits === edits) return;
  takePart = nextTakePart;
  edits = nextEdits;
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether this session may run a Timer or Stopwatch: re-renders only when that changes. */
export function useTimerTakePart(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => takePart,
    () => false,
  );
}

/** Whether this session is an Editor's (a gathering piece's Editor-only control, the Balloons' message). */
export function usePieceEditor(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => edits,
    () => false,
  );
}

/** Send one press: the whole new clock as a `piece-timer` delta. A no-op when the session may not run it. */
export function pressTimerPiece(elementId: string, state: PieceTimer): void {
  if (!takePart || !send) return;
  send(elementId, { kind: 'piece-timer', state });
}

/**
 * Send one gathering piece's act (docs/specs/009-elements/gathering-pieces.md "The wire"): a burst, a watering, a
 * visit's minutes, through the same path a Timer's press takes. A no-op when the session may not take part. True when
 * it went.
 */
export function sendPieceDelta(elementId: string, act: PlayAct): boolean {
  if (!takePart || !send) return false;
  send(elementId, { kind: 'piece-play', act });
  return true;
}

/** Mount once in the editor host: the session's `can.takePart` and its delta path. */
export function useTimerPieceControls(
  allowed: boolean,
  applyElementDelta: Send,
  isEditor = false,
): void {
  useEffect(() => {
    setTimerPieceControls({ takePart: allowed, send: applyElementDelta, edits: isEditor });
  }, [allowed, applyElementDelta, isEditor]);
  useEffect(() => () => setTimerPieceControls(null), []);
}
