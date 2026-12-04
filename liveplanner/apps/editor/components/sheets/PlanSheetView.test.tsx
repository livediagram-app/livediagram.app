// @vitest-environment jsdom
// The Sheet element (docs/specs/029-sheets/sheet.md; blueprint sheet-element.md "Editor components"): its faces
// while it cannot show the grid (loading, an error with Try Again, gone with Remove for an editor), the grid in
// Plan mode, drawn only elsewhere with nothing offered on double-click, Import CSV (an empty sheet replaced at
// once, a filled one asking first), and maximising without losing anything.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyLayout, type SheetJson } from '@liveplanner/sheets';
import type { Element, ShapeElement } from '@liveplanner/project';
import * as api from '@/lib/api/sheets';
import { CanvasSurfaceProvider } from '@/components/canvas/CanvasSurfaceContext';
import { PlanProvider, type PlanContextValue } from '@/components/plan/PlanContext';
import {
  finishRestore,
  getMaximisedPlanId,
  maximisePlanElement,
  releasePlanElement,
} from '@/hooks/plan/maximised-plan';
import { SheetsBridgeContext, type SheetsBridge } from '@/hooks/sheets/useSheetsBridge';
import { forgetSheetStores, sheetStoreOf } from './sheet-store-client';
import { pointingTargetFor } from './sheet-pointing';
import { PlanSheetView } from './PlanSheetView';
import { SHEET_CSV_BYTES_MAX } from './sheet-csv';
import { SheetChartsContext } from './sheet-charts-context';
import { PLAN_UI_FONT } from '@/lib/plan-font';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
// Off but for the Setup Sheet phone case below.
let phone = false;
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => phone,
}));
vi.mock('@/lib/api/sheets', () => ({
  fetchSheets: vi.fn(),
  createSheet: vi.fn(),
  writeSheet: vi.fn(),
  deleteSheet: vi.fn(),
}));

// A find timeout for lazily loaded UI, generous because a loaded full suite delays the dynamic import.
const LOAD_WAIT = 8_000;
const by = { id: 'me', name: 'Me', color: '#000000' };
let seq = 19;
const rand = () => ((seq = (seq * 16807) % 2147483647) - 1) / 2147483646;
let docSeq = 0;
const fetchSheets = vi.mocked(api.fetchSheets);
const writeSheet = vi.mocked(api.writeSheet);

const sheetJson = (id: string, over: Partial<SheetJson> = {}): SheetJson => ({
  id,
  tabId: 't1',
  title: 'Budget',
  layout: emptyLayout(rand, 5, 3),
  cells: [],
  rev: 0,
  createdAt: 0,
  updatedAt: 0,
  updatedBy: by,
  ...over,
});

const element = (planSheet: { sheetId: string; copyOf?: string }): ShapeElement => ({
  id: 'el1',
  type: 'shape',
  shape: 'plan-sheet',
  x: 0,
  y: 0,
  width: 400,
  height: 300,
  planSheet,
});

function bridge(over: Partial<SheetsBridge> = {}) {
  const b = {
    scope: { projectId: `docV${docSeq++}`, ownerId: 'o', shareCode: null, tabId: null },
    activeTabId: 't1',
    self: by,
    canEdit: true,
    canShape: true,
    locale: 'en-GB',
    peers: [],
    pushUndo: vi.fn(),
    toast: vi.fn(),
    notify: vi.fn(),
    sendPresence: vi.fn(),
    commitElements: vi.fn(),
    placeElement: vi.fn(),
    tickElements: vi.fn(),
    selectElement: vi.fn(),
    sheetRetitled: vi.fn(),
    attach: vi.fn(() => () => {}),
    ...over,
  } satisfies SheetsBridge;
  return b;
}

const announce = vi.fn();
const plan = () =>
  ({
    announce,
    items: new Map(),
    types: [],
    statusNames: new Map(),
  }) as unknown as PlanContextValue;

function draw(el: ShapeElement, b: SheetsBridge | null, p: PlanContextValue | undefined = plan()) {
  const tree = (
    <CanvasSurfaceProvider surface="light">
      <PlanProvider value={p}>
        <SheetsBridgeContext.Provider value={b}>
          <div data-element-id={el.id}>
            <PlanSheetView element={el} fontFamily="Inter" />
          </div>
        </SheetsBridgeContext.Provider>
      </PlanProvider>
    </CanvasSurfaceProvider>
  );
  return render(tree);
}

// jsdom has no ResizeObserver; the toolbar and grid only measure with one.
class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', NoResize);
  // jsdom lays nothing out: scrolling the active cell into view is a no-op.
  window.Element.prototype.scrollTo = () => {};
  vi.clearAllMocks();
  forgetSheetStores();
  fetchSheets.mockResolvedValue([]);
  // The server takes each write as sent (they go one at a time, each after the last is answered).
  let rev = 0;
  writeSheet.mockImplementation(async (_s, _id, req) => ({
    applied: req.write,
    rev: ++rev,
    cells: [],
  }));
});
afterEach(() => {
  phone = false;
  vi.unstubAllGlobals();
  finishRestore();
  releasePlanElement(getMaximisedPlanId() ?? '');
  cleanup();
});

describe('the faces', () => {
  it('draws only the frame and its title outside the editor', () => {
    draw(element({ sheetId: 'sheetAAAA' }), null, undefined);
    expect(screen.getByText('Sheet')).toBeTruthy();
    expect(fetchSheets).not.toHaveBeenCalled();
  });

  it('says Loading while the tab loads', () => {
    fetchSheets.mockReturnValue(new Promise(() => {}));
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    expect(screen.getByText('Opening Sheet')).toBeTruthy();
  });

  it('offers Try Again when the tab could not load, and loads again', async () => {
    fetchSheets.mockRejectedValueOnce(new Error('offline'));
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText("Couldn't load this sheet");
    fetchSheets.mockResolvedValueOnce([sheetJson('sheetAAAA')]);
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await screen.findByText('Budget');
    expect(fetchSheets).toHaveBeenCalledTimes(2);
  });

  it('offers an editor Remove for a sheet no longer in the project', async () => {
    const b = bridge();
    draw(element({ sheetId: 'goneAAAA1' }), b);
    await screen.findByText('This sheet is no longer in this plan');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const map = vi.mocked(b.commitElements).mock.calls[0]![0] as (els: Element[]) => Element[];
    const els = [{ id: 'el1' }, { id: 'el2' }] as Element[];
    expect(map(els).map((e) => e.id)).toEqual(['el2']);
  });

  it('offers no Remove to someone who cannot edit', async () => {
    draw(element({ sheetId: 'goneAAAA1' }), bridge({ canEdit: false }));
    await screen.findByText('This sheet is no longer in this plan');
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('says Loading for a copy still being made', async () => {
    draw(element({ sheetId: 'copyAAAA1', copyOf: 'srcAAAAA1' }), bridge({ canEdit: false }));
    await waitFor(() => expect(fetchSheets).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.getByText('Opening Sheet')).toBeTruthy();
  });
});

// docs/specs/029-sheets/sheet.md "Keyboard": a Sheet filling the view takes the focus when nothing else holds it.
describe('the focus when the Sheet fills the view', () => {
  const grid = () => screen.getByLabelText('Budget grid');
  it('goes to the grid of a maximised Sheet, so typing lands in its active cell', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    expect(document.activeElement).not.toBe(grid());
    act(() => maximisePlanElement('el1', 'Sheet'));
    await waitFor(() => expect(document.activeElement).toBe(grid()));
  });

  it('is left where it is when something else holds it', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const elsewhere = document.createElement('input');
    document.body.appendChild(elsewhere);
    elsewhere.focus();
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    act(() => maximisePlanElement('el1', 'Sheet'));
    await act(async () => {});
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });

  it('is not taken by a Sheet someone may only read', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge({ canEdit: false }));
    await screen.findByText('Budget');
    act(() => maximisePlanElement('el1', 'Sheet'));
    await act(async () => {});
    expect(document.activeElement).toBe(document.body);
  });
});

describe('the grid', () => {
  it('draws the sheet with its toolbar and formula bar in Plan mode', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const b = bridge();
    draw(element({ sheetId: 'sheetAAAA' }), b);
    await screen.findByText('Budget');
    expect(document.querySelector('[data-plan-slot="el1"]')).toBeTruthy();
    // Moving announces the cell through the board's live region.
    fireEvent.keyDown(screen.getByLabelText('Budget grid'), { key: 'ArrowDown' });
    expect(announce).toHaveBeenCalledWith('A2');
    expect(document.body.textContent).toContain('A');
    // Double-clicking a Sheet in Plan mode offers nothing.
    fireEvent.doubleClick(screen.getByText('Budget'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // A Sheet goes only on a tab in Plan (sheet.md "Only in Plan"), so nothing offers to switch.
  it('offers nothing on a double-click without a plan', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge(), undefined);
    await screen.findByText('Budget');
    fireEvent.doubleClick(screen.getByText('Budget'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Switch to Plan' })).toBeNull();
  });

  it('draws a read-only Sheet without the toolbar', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge({ canEdit: false }));
    await screen.findByText('Budget');
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
  });

  // The board's rule on its own tab (fonts.md "On Sheet tabs and charts"): the UI face at the root, the tab's face
  // handed to the title only, so a Sheet tab and the same Sheet in a Dashboard slot letter alike.
  it('letters its cells in the UI face and its title in the tab face', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const { container } = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    const title = await screen.findByText('Budget');
    const root = container.querySelector<HTMLElement>('[data-plan-sheet]')!;
    expect(root.style.fontFamily).toBe(PLAN_UI_FONT);
    expect(root.style.getPropertyValue('--plan-heading-font')).toBe('Inter');
    expect(title.style.fontFamily).toBe('var(--plan-heading-font)');
  });

  it('tracks focus within the Sheet', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    const title = await screen.findByText('Budget');
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    fireEvent.focus(title);
    fireEvent.blur(title, { relatedTarget: outside });
    const menu = document.createElement('div');
    menu.setAttribute('data-menu-surface', '');
    const item = document.createElement('button');
    menu.appendChild(item);
    document.body.appendChild(menu);
    fireEvent.focus(title);
    fireEvent.blur(title, { relatedTarget: item });
    outside.remove();
    menu.remove();
  });
});

describe('pointing into a formula', () => {
  it("lets another sheet of the tab put its cells in this sheet's formula while it is written", async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    expect(pointingTargetFor('sheetBBBB', 't1')).toBeNull();
    const grid = screen.getByLabelText('Budget grid');
    fireEvent.keyDown(grid, { key: '=' });
    const editor = await waitFor(() => {
      const el = document.querySelector<HTMLTextAreaElement>('[data-sheet-editor="sheetAAAA"]');
      if (!el) throw new Error('no editor');
      return el;
    });
    const target = pointingTargetFor('sheetBBBB', 't1')!;
    expect(target).toBeTruthy();
    // The sheet itself is never its own target.
    expect(pointingTargetFor('sheetAAAA', 't1')).toBeNull();
    let ok = false;
    act(() => {
      ok = target.point({ r: 1, c: 1 }, { r: 1, c: 1 }, 'Other');
    });
    expect(ok).toBe(true);
    await waitFor(() => expect(editor.value).toBe('=Other!B2'));
    // A drag grows the pointed reference into a range.
    act(() => {
      target.point({ r: 1, c: 1 }, { r: 2, c: 2 }, 'Other');
    });
    await waitFor(() => expect(editor.value).toBe('=Other!B2:C3'));
    const focus = vi.spyOn(editor, 'focus');
    act(() => target.refocus());
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    // Typing on: a point where no reference fits is refused.
    fireEvent.change(editor, { target: { value: '=SUM' } });
    await waitFor(() => expect(editor.value).toBe('=SUM'));
    act(() => {
      ok = target.point({ r: 0, c: 0 }, { r: 0, c: 0 }, '');
    });
    expect(ok).toBe(false);
    // The edit ends: the target goes.
    fireEvent.keyDown(editor, { key: 'Escape' });
    await waitFor(() => expect(pointingTargetFor('sheetBBBB', 't1')).toBeNull());
    expect(target.point({ r: 0, c: 0 }, { r: 0, c: 0 }, '')).toBe(false);
  });

  it('refocuses nothing once the editor has gone', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    fireEvent.keyDown(screen.getByLabelText('Budget grid'), { key: '=' });
    await waitFor(() => expect(pointingTargetFor('sheetBBBB', 't1')).toBeTruthy());
    const target = pointingTargetFor('sheetBBBB', 't1')!;
    document.querySelector('[data-sheet-editor="sheetAAAA"]')!.remove();
    expect(() => target.refocus()).not.toThrow();
  });
});

describe('Import CSV', () => {
  const pick = (container: HTMLElement, text: string) => {
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File([text], 'data.csv', { type: 'text/csv' });
    Object.defineProperty(file, 'text', { value: async () => text });
    fireEvent.change(input, { target: { files: [file] } });
    return input;
  };
  const sentCells = () =>
    writeSheet.mock.calls.flatMap(([, , req]) =>
      req.write.kind === 'cells' ? req.write.cells : [],
    );

  it('shows the setup placeholder for a sheet awaiting setup, and ends setup once cells arrive', async () => {
    const layout = { ...emptyLayout(rand, 5, 3), setupPending: true as const };
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA', { layout })]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    expect(await screen.findByText('Not set up yet')).toBeTruthy();
    expect(screen.queryByRole('grid')).toBeNull();
    // Not placed by this person: the dialog waits for Set Up Sheet.
    expect(screen.queryByRole('dialog')).toBeNull();
    // The button and the lazily loaded dialog both arrive late when the machine is busy: wait for each.
    fireEvent.click(
      await screen.findByRole('button', { name: 'Set Up Sheet' }, { timeout: LOAD_WAIT }),
    );
    expect(
      await screen.findByRole('dialog', { name: 'Set Up Your Sheet' }, { timeout: LOAD_WAIT }),
    ).toBeTruthy();
    // A sheet with cells (an agent filled it) puts it away and is no longer pending.
    cleanup();
    forgetSheetStores();
    fetchSheets.mockResolvedValue([
      sheetJson('sheetAAAA', {
        layout,
        cells: [{ r: layout.rows[0]!, c: layout.cols[0]!, i: { n: 1 } }],
      }),
    ]);
    draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    expect(screen.queryByText('Not set up yet')).toBeNull();
    await waitFor(() =>
      expect(
        writeSheet.mock.calls.some(
          ([, , req]) =>
            req.write.kind === 'layout' &&
            req.write.changes.some((ch) => ch.k === 'options' && ch.setupPending === false),
        ),
      ).toBe(true),
    );
    // The test's own budget covers the two LOAD_WAIT finds above plus the rest.
  }, 25_000);

  it('opens the file picker from the header menu', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const { container } = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const click = vi.spyOn(input, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Sheet Settings' }));
    fireEvent.click(await screen.findByText('Import CSV…'));
    expect(click).toHaveBeenCalled();
  });

  it('replaces an empty sheet at once', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const { container } = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    const input = pick(container, 'x,1');
    expect(input.value).toBe('');
    await waitFor(() =>
      expect(sentCells().some((c) => c.i && 's' in c.i && c.i.s === 'x')).toBe(true),
    );
    expect(screen.queryByRole('dialog', { name: 'Import CSV' })).toBeNull();
  });

  it('ignores a change with no file', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const { container } = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(input, { target: { files: [] } });
    await act(async () => {});
    expect(writeSheet).not.toHaveBeenCalled();
  });

  // sheet.md "CSV": past the cap, refused before it is read (a picked file was read whole, which held the tab).
  it('refuses a file past the cap unread', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const { container } = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'huge.csv', { type: 'text/csv' });
    const text = vi.fn(async () => 'x,1');
    Object.defineProperty(file, 'text', { value: text });
    Object.defineProperty(file, 'size', { value: SHEET_CSV_BYTES_MAX + 1 });
    fireEvent.change(input, { target: { files: [file] } });
    await act(async () => {});
    expect(text).not.toHaveBeenCalled();
    expect(writeSheet).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Import CSV' })).toBeNull();
  });

  async function filled() {
    const s = sheetJson('sheetAAAA');
    s.cells = [{ r: s.layout.rows[0]!, c: s.layout.cols[0]!, i: { s: 'old' } }];
    fetchSheets.mockResolvedValue([s]);
    const view = draw(element({ sheetId: 'sheetAAAA' }), bridge());
    await screen.findByText('Budget');
    pick(view.container, 'new');
    const prompt = await screen.findByRole('dialog', { name: 'Import CSV' });
    expect(screen.getByText('This sheet already has cells.')).toBeTruthy();
    const outer = vi.fn();
    document.body.addEventListener('pointerdown', outer);
    fireEvent.pointerDown(prompt);
    document.body.removeEventListener('pointerdown', outer);
    expect(outer).not.toHaveBeenCalled();
    return s;
  }

  it('asks first for a filled sheet: Cancel changes nothing', async () => {
    await filled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Import CSV' })).toBeNull();
    expect(writeSheet).not.toHaveBeenCalled();
  });

  it('asks first for a filled sheet: Replace Sheet clears it and reads the file from A1', async () => {
    const s = await filled();
    fireEvent.click(screen.getByRole('button', { name: 'Replace Sheet' }));
    expect(screen.queryByRole('dialog', { name: 'Import CSV' })).toBeNull();
    await waitFor(() => expect(writeSheet).toHaveBeenCalled());
    const cells = sentCells();
    // A1 cleared, then the file written to A1.
    expect(
      cells.filter((c) => c.r === s.layout.rows[0] && c.c === s.layout.cols[0]).map((c) => c.i),
    ).toEqual([null, { s: 'new' }]);
  });

  it('asks first for a filled sheet: Insert at Selection keeps the other cells', async () => {
    await filled();
    fireEvent.click(screen.getByRole('button', { name: 'Insert at Selection' }));
    expect(screen.queryByRole('dialog', { name: 'Import CSV' })).toBeNull();
    await waitFor(() => expect(writeSheet).toHaveBeenCalled());
    expect(sentCells().some((c) => c.i === null)).toBe(false);
  });
});

describe('maximising', () => {
  it('moves the same Sheet into the overlay and lets go of it without a plan', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const b = bridge();
    const el = element({ sheetId: 'sheetAAAA' });
    const view = draw(el, b);
    const title = await screen.findByText('Budget');
    act(() => maximisePlanElement('el1', 'Sheet'));
    expect(document.querySelector('[data-maximised-board]')).toBeTruthy();
    expect(screen.getByText('Budget')).toBe(title);
    const slot = document.querySelector<HTMLElement>('[data-plan-slot="el1"]')!;
    expect(slot.style.borderStyle).toBe('solid');
    // Losing the plan lets the maximised Sheet go.
    view.rerender(
      <CanvasSurfaceProvider surface="light">
        <PlanProvider value={undefined}>
          <SheetsBridgeContext.Provider value={b}>
            <div data-element-id="el1">
              <PlanSheetView element={el} />
            </div>
          </SheetsBridgeContext.Provider>
        </PlanProvider>
      </CanvasSurfaceProvider>,
    );
    expect(getMaximisedPlanId()).toBeNull();
  });
});

describe('a Sheet tab’s name', () => {
  // docs/specs/026-plan/plan-tabs.md "Names": a Sheet tab and its sheet share one name.
  it('follows the sheet’s title when it changes, not when the sheet first draws', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const b = bridge();
    draw(element({ sheetId: 'sheetAAAA' }), b);
    await screen.findByText('Budget');
    expect(b.sheetRetitled).not.toHaveBeenCalled();
    act(() => {
      sheetStoreOf(b).write('sheetAAAA', { kind: 'title', title: 'Costs' });
    });
    await waitFor(() => expect(b.sheetRetitled).toHaveBeenCalledWith('sheetAAAA', 'Costs'));
  });

  it('is left alone by someone who may not shape the Sheet', async () => {
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA')]);
    const b = bridge({ canShape: false });
    draw(element({ sheetId: 'sheetAAAA' }), b);
    await screen.findByText('Budget');
    act(() => {
      sheetStoreOf(b).write('sheetAAAA', { kind: 'title', title: 'Costs' });
    });
    await act(async () => {});
    expect(b.sheetRetitled).not.toHaveBeenCalled();
  });
});

// docs/specs/029-sheets/sheet.md "Sheet templates": a template set up in a Dashboard slot showing another tab's Sheet
// has no chart, and says nothing about it (only Insert Chart there says to open the Sheet's tab).
describe('a template set up in a slot showing another tab’s Sheet', () => {
  it('sets the sheet up with no chart and no toast', async () => {
    const layout = { ...emptyLayout(rand), setupPending: true as const };
    fetchSheets.mockResolvedValue([sheetJson('sheetAAAA', { layout })]);
    const b = bridge();
    const el = element({ sheetId: 'sheetAAAA' });
    render(
      <CanvasSurfaceProvider surface="light">
        <PlanProvider value={plan()}>
          <SheetsBridgeContext.Provider value={b}>
            <SheetChartsContext.Provider value={{ elements: [], editable: false }}>
              <div data-element-id={el.id}>
                <PlanSheetView element={el} fontFamily="Inter" />
              </div>
            </SheetChartsContext.Provider>
          </SheetsBridgeContext.Provider>
        </PlanProvider>
      </CanvasSurfaceProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Set Up Sheet' }));
    await screen.findByRole('dialog', { name: 'Set Up Your Sheet' });
    fireEvent.click(screen.getByRole('radio', { name: /^Budget/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Next: Style' }));
    fireEvent.click(screen.getByRole('button', { name: /Create Sheet/ }));
    await waitFor(() => expect(sheetStoreOf(b).sheet('sheetAAAA')!.cells.size).toBeGreaterThan(0));
    expect(b.toast).not.toHaveBeenCalled();
    expect(b.placeElement).not.toHaveBeenCalled();
  });
});
