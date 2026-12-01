'use client';

// Editing in Real 3D (docs/specs/008-canvas/3d-view.md "Editing in 3D"): a press on a piece's model selects that
// piece. The pieces' own drawings, which take presses flat, stand hidden in the scene and are not where their models
// show, so a press is traced into the scene and handed to the piece's element as if it had landed on its drawing;
// everything after (select, drag, menu, double click) runs as it does flat. A click that did not drag also presses the
// piece's own control (`data-piece-main`), as a click on its flat face did (Work Tracker 1559: a Screen selected, its
// blue box shown, and never opened).

import { useEffect, type Ref } from 'react';
import { isDragTravel } from '@liveworkspace/workbench/lib/press-gestures';
import { real3DPieceAt } from '@/lib/real-3d/real-3d-pick';

const HANDED = new WeakSet<Event>();
/** Presses on the editor's own controls (handles, toolbars, buttons, inputs) are left alone. */
const CONTROLS =
  'button, input, textarea, select, a, [role="toolbar"], [role="menu"], [data-selection-grips] *';
/** A piece's own control, the one a click on its face presses (lib/avatar-click-intent's PIECE_MAIN_ATTR). */
const PIECE_MAIN = '[data-piece-main]';

export function useScenePresses(on: boolean, mainRef: Ref<HTMLElement>): void {
  useEffect(() => {
    const main = mainRef && 'current' in mainRef ? mainRef.current : null;
    if (!on || !main) return undefined;
    // The piece a press on the scene is for, or null when it is the editor's own control, meets no piece, or already
    // landed on that piece's drawing.
    const pieceFor = (e: Event): { id: string; host: Element } | null => {
      if (HANDED.has(e) || !(e instanceof MouseEvent)) return null;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest(CONTROLS)) return null;
      const id = real3DPieceAt(e.clientX, e.clientY);
      if (!id) return null;
      if (target.closest('[data-element-id]')?.getAttribute('data-element-id') === id) return null;
      const host = main.querySelector(`[data-element-id="${CSS.escape(id)}"]`);
      return host ? { id, host } : null;
    };
    // Where the last handed primary press went down, and on which piece: its click presses the piece's control only
    // when it is the same piece and the press never travelled (a drag moves the piece and presses nothing).
    let pressed: { id: string; x: number; y: number } | null = null;
    const handOn = (make: (e: MouseEvent, host: Element) => Event) => (e: Event) => {
      const piece = pieceFor(e);
      if (!piece) return;
      const m = e as MouseEvent;
      if (e.type === 'pointerdown')
        pressed = m.button === 0 ? { id: piece.id, x: m.clientX, y: m.clientY } : null;
      e.stopPropagation();
      e.preventDefault();
      const next = make(m, piece.host);
      HANDED.add(next);
      piece.host.dispatchEvent(next);
    };
    const click = (e: Event) => {
      const piece = pieceFor(e);
      if (!piece) return;
      const m = e as MouseEvent;
      e.stopPropagation();
      const from = pressed;
      pressed = null;
      if (m.button !== 0 || !from || from.id !== piece.id) return;
      if (isDragTravel(m.clientX - from.x, m.clientY - from.y)) return;
      // A click on its own control, which stops there (usePressWithoutDrag): an idle Screen has none, so it is only
      // selected (screen-and-room-sign.md "The idle face is not pressable").
      piece.host.querySelector<HTMLElement>(PIECE_MAIN)?.click();
    };
    const mouseInit = (e: MouseEvent): MouseEventInit => ({
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: e.clientX,
      clientY: e.clientY,
      screenX: e.screenX,
      screenY: e.screenY,
      button: e.button,
      buttons: e.buttons,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      metaKey: e.metaKey,
      ctrlKey: e.ctrlKey,
      detail: e.detail,
    });
    const down = handOn((e) => {
      const p = e as PointerEvent;
      return new PointerEvent('pointerdown', {
        ...mouseInit(e),
        pointerId: p.pointerId,
        pointerType: p.pointerType,
        isPrimary: p.isPrimary,
      });
    });
    const up = handOn((e) => {
      const p = e as PointerEvent;
      return new PointerEvent('pointerup', {
        ...mouseInit(e),
        pointerId: p.pointerId,
        pointerType: p.pointerType,
        isPrimary: p.isPrimary,
      });
    });
    const dbl = handOn((e) => new MouseEvent('dblclick', mouseInit(e)));
    const menu = handOn((e) => new MouseEvent('contextmenu', mouseInit(e)));
    main.addEventListener('pointerdown', down, true);
    main.addEventListener('pointerup', up, true);
    main.addEventListener('dblclick', dbl, true);
    main.addEventListener('contextmenu', menu, true);
    main.addEventListener('click', click, true);
    return () => {
      main.removeEventListener('click', click, true);
      main.removeEventListener('pointerdown', down, true);
      main.removeEventListener('pointerup', up, true);
      main.removeEventListener('dblclick', dbl, true);
      main.removeEventListener('contextmenu', menu, true);
    };
  }, [on, mainRef]);
}
