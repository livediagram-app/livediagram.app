// Each person's own state on a model page (docs/specs/032-model/model-pages.md "The viewport"): the selected parts,
// the gizmo's mode, the snap, a camera view asked for, and whether the Part panel is shut. Never synced; a tiny store
// so a change redraws only what reads it.
import { useSyncExternalStore } from 'react';

export type GizmoMode = 'move' | 'turn' | 'size';
export type CameraView = 'home' | 'top' | 'front' | 'right' | 'fit';

// The snap steps, mm; 0 is Off.
export const SNAP_STEPS = [0, 0.1, 0.5, 1, 2, 5, 10] as const;
export const DEFAULT_SNAP = 1;

export type ModelUi = {
  // The page the selection is on; a selection is a page's own.
  pageId: string | null;
  selection: readonly string[];
  mode: GizmoMode;
  snap: number;
  // Raised for each view asked for, so the same view twice moves the camera twice.
  view: { name: CameraView; n: number } | null;
  // Shut with its × until the selection changes.
  panelShut: boolean;
  // A tools menu a key opened (M: Mirror, L: Align), or the plate's button on the plate, raised each time.
  menu: { name: 'mirror' | 'align' | 'plate'; n: number } | null;
  // A model dialog open: the 3D Print export, or the icon to make 3D.
  dialog: 'export' | 'icon' | null;
  // Raised for each ask to type a text part's words (Edit Text, a double-click): the Part panel's Text field takes
  // the focus.
  editText: number;
  // The plate in view on each model page, 1 up (docs/specs/032-model/model-pages.md "Plates"); absent is the first.
  plateInView: Readonly<Record<string, number>>;
};

let state: ModelUi = {
  pageId: null,
  selection: [],
  mode: 'move',
  snap: DEFAULT_SNAP,
  view: null,
  panelShut: false,
  menu: null,
  dialog: null,
  editText: 0,
  plateInView: {},
};
const listeners = new Set<() => void>();

function set(next: Partial<ModelUi>): void {
  state = { ...state, ...next };
  for (const fn of listeners) fn();
}

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

export const modelUi = {
  get: (): ModelUi => state,
  subscribe: (fn: () => void): (() => void) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Selects `ids` on `pageId` (none clears it). */
  select(pageId: string | null, ids: readonly string[]): void {
    if (state.pageId === pageId && sameIds(state.selection, ids)) return;
    set({ pageId, selection: [...ids], panelShut: false });
  },
  /** Adds the ids, or takes them away when every one is already selected (Shift). */
  toggle(pageId: string, ids: readonly string[]): void {
    const sel = state.pageId === pageId ? state.selection : [];
    const all = ids.every((id) => sel.includes(id));
    this.select(
      pageId,
      all ? sel.filter((id) => !ids.includes(id)) : [...new Set([...sel, ...ids])],
    );
  },
  /** Keeps only the selected ids still in the model (after an undo, a peer's delete). */
  keep(pageId: string, exists: (id: string) => boolean): void {
    if (state.pageId !== pageId) return;
    const kept = state.selection.filter(exists);
    if (kept.length !== state.selection.length) set({ selection: kept });
  },
  setMode: (mode: GizmoMode) => set({ mode }),
  setSnap: (snap: number) => set({ snap }),
  view(name: CameraView): void {
    set({ view: { name, n: (state.view?.n ?? 0) + 1 } });
  },
  shutPanel: () => set({ panelShut: true }),
  openMenu(name: 'mirror' | 'align' | 'plate'): void {
    set({ menu: { name, n: (state.menu?.n ?? 0) + 1 } });
  },
  openDialog: (dialog: 'export' | 'icon' | null) => set({ dialog }),
  /** Opens the Part panel on the selected text's words, ready to type. */
  editText: () => set({ panelShut: false, editText: state.editText + 1 }),
  /** Shows plate `n` of `pageId`: the selection, on the plate left, clears. */
  showPlate(pageId: string, n: number): void {
    if ((state.plateInView[pageId] ?? 1) === n) return;
    set({
      plateInView: { ...state.plateInView, [pageId]: n },
      ...(state.pageId === pageId ? { selection: [] } : {}),
    });
  },
  /** For tests. */
  reset(): void {
    state = {
      pageId: null,
      selection: [],
      mode: 'move',
      snap: DEFAULT_SNAP,
      view: null,
      panelShut: false,
      menu: null,
      dialog: null,
      editText: 0,
      plateInView: {},
    };
    for (const fn of listeners) fn();
  },
};

export function useModelUi(): ModelUi {
  return useSyncExternalStore(modelUi.subscribe, modelUi.get, modelUi.get);
}

/** The selection on `pageId`: empty for any other page. */
const NONE: readonly string[] = [];
export const selectionOn = (ui: ModelUi, pageId: string | null): readonly string[] =>
  pageId && ui.pageId === pageId ? ui.selection : NONE;

/** A value rounded to the snap (Off: kept to 0.01 mm). */
export const snapTo = (v: number, snap: number): number =>
  snap > 0 ? Math.round(v / snap) * snap : Math.round(v * 100) / 100;
