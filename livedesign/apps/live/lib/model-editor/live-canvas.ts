// The live viewport's WebGL canvas (docs/specs/032-model/model-pages.md "The viewport"): drawn under the elements
// on its sheet (ModelPagesLayer) while the viewport's presses are taken over them (ModelCanvasOverlay), so the one
// that draws it finds it here.
import { useSyncExternalStore } from 'react';

let canvas: HTMLCanvasElement | null = null;
const listeners = new Set<() => void>();

export const liveCanvas = {
  get: (): HTMLCanvasElement | null => canvas,
  set: (next: HTMLCanvasElement | null): void => {
    if (next === canvas) return;
    canvas = next;
    for (const fn of listeners) fn();
  },
  subscribe: (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const useLiveCanvas = (): HTMLCanvasElement | null =>
  useSyncExternalStore(liveCanvas.subscribe, liveCanvas.get, () => null);

/** Whether the page is dark now (the `dark` class on the document), followed as it changes. */
export function useDocumentDark(): boolean {
  return useSyncExternalStore(
    (fn) => {
      const o = new MutationObserver(fn);
      o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      return () => o.disconnect();
    },
    () => document.documentElement.classList.contains('dark'),
    () => false,
  );
}

/** The viewport now live, for the tools that place a part where the camera looks. */
export type LiveViewport = {
  viewCentre: () => [number, number];
  dolly: (factor: number) => void;
  // The plate point under a window point, mm; null off the plate's plane.
  platePointAt: (clientX: number, clientY: number) => [number, number] | null;
};
let viewportNow: LiveViewport | null = null;
export const liveViewport = {
  get: (): LiveViewport | null => viewportNow,
  set(next: LiveViewport | null): void {
    viewportNow = next;
  },
};
