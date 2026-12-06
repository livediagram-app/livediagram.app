// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmbedChrome, type EmbedChromeProps } from './EmbedChrome';

const ONE = [{ id: 't1', name: 'Overview' }];
const TWO = [...ONE, { id: 't2', name: 'Details' }];
const THIRTY = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, name: `Service ${i}` }));

const ROW = 28;
const PAD = 4;

function chrome(over: Partial<EmbedChromeProps> = {}) {
  return (
    <EmbedChrome
      tabs={TWO}
      activeId="t2"
      onSelectTab={() => {}}
      appName="anyapp"
      openUrl={null}
      {...over}
    />
  );
}

// A layout for jsdom, which has none: the switcher's top at `switcherTop`, every row ROW tall, and the menu as tall as
// its inline max height (the browser's own clamp of a taller list).
let switcherTop = 300;
function stubLayout() {
  const isMenu = (el: Element) => el.hasAttribute('data-embed-tab-menu');
  const isRow = (el: Element) => el.getAttribute('role') === 'menuitemradio';
  // A row's place in the menu's content; on screen it moves up by the menu's scroll (the menu's own top is 0).
  const rowTop = (el: Element) => PAD + Array.from(el.parentElement!.children).indexOf(el) * ROW;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const top =
      this.getAttribute('aria-haspopup') === 'menu'
        ? switcherTop
        : isRow(this)
          ? rowTop(this) - this.parentElement!.scrollTop
          : 0;
    return {
      top,
      left: 120,
      bottom: top + 28,
      right: 240,
      width: 120,
      height: 28,
      x: 120,
      y: top,
      toJSON() {},
    };
  });
  const getter = (
    name: 'offsetTop' | 'offsetHeight' | 'clientHeight' | 'scrollHeight',
    get: (el: HTMLElement) => number,
  ) =>
    vi.spyOn(HTMLElement.prototype, name, 'get').mockImplementation(function (this: HTMLElement) {
      return get(this);
    });
  getter('offsetTop', (el) => (isRow(el) ? rowTop(el) : 0));
  getter('offsetHeight', (el) => (isRow(el) ? ROW : 0));
  getter('scrollHeight', (el) => (isMenu(el) ? 2 * PAD + el.children.length * ROW : 0));
  getter('clientHeight', (el) => {
    if (!isMenu(el)) return 0;
    const full = 2 * PAD + el.children.length * ROW;
    return Math.min(full, parseFloat(el.style.maxHeight) || full);
  });
}

beforeEach(() => {
  switcherTop = 300;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The embed's chrome (docs/specs/013-workspace/embeds.md "What renders" in every product).
describe('EmbedChrome', () => {
  it('links out to the share view with the app named', () => {
    render(chrome({ tabs: ONE, activeId: 't1', openUrl: '/x/shared?s=CODE' }));
    const link = screen.getByRole('link', { name: 'Open in anyapp' });
    expect(link.getAttribute('href')).toBe('/x/shared?s=CODE');
  });

  it('draws no badge without a share view, and the tab switcher only for several tabs', () => {
    const { rerender } = render(chrome({ tabs: ONE, activeId: 't1' }));
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    rerender(chrome());
    expect(screen.getByRole('button').textContent).toContain('Details');
  });

  it('switches tabs from the switcher menu, and names the menu as the app does', async () => {
    const onSelectTab = vi.fn();
    render(chrome({ onSelectTab, menuLabel: 'Pages' }));
    fireEvent.click(screen.getByRole('button', { name: /Details/ }));
    expect((await screen.findByRole('menu')).getAttribute('aria-label')).toBe('Pages');
    fireEvent.click(await screen.findByRole('menuitemradio', { name: /Overview/ }));
    expect(onSelectTab).toHaveBeenCalledWith('t1');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it("keeps its pointer presses off the canvas, and names an unknown tab 'Tab'", () => {
    const onCanvas = vi.fn();
    render(<div onPointerDown={onCanvas}>{chrome({ activeId: 'gone' })}</div>);
    const switcher = screen.getByRole('button');
    expect(switcher.textContent).toContain('Tab');
    fireEvent.pointerDown(switcher);
    expect(onCanvas).not.toHaveBeenCalled();
  });

  // A live embed kept on one tab (liveworkspace/docs/specs/004-index/live-embeds.md "A fixed tab"): no switcher.
  it("draws no tab switcher in a live embed's frame kept on one tab", () => {
    window.history.replaceState(null, '', '/embed/workbench?d=x&live=1&tabs=fixed');
    try {
      render(chrome());
      expect(screen.queryByRole('button')).toBeNull();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  // Work Tracker 1600: 18 tabs in a short frame squashed every row to ~16 px and cut its name.
  it('keeps every row of 30 tabs at full height and scrolls the menu, opening on the current tab', async () => {
    stubLayout();
    render(chrome({ tabs: THIRTY, activeId: 't25' }));
    fireEvent.click(screen.getByRole('button', { name: /Service 25/ }));
    const menu = await screen.findByRole('menu');
    const rows = await screen.findAllByRole('menuitemradio');
    expect(rows).toHaveLength(30);
    for (const row of rows) expect(row.className).toMatch(/\bshrink-0\b/);
    expect(menu.className).toMatch(/\boverflow-y-auto\b/);
    // The room above the switcher (300) less the gap and the edge: the list (848) scrolls inside it.
    expect(menu.style.maxHeight).toBe('288px');
    expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    // The current tab, row 25 (top 704), sits in the middle of the 288 px view.
    expect(menu.scrollTop).toBe(Math.round(PAD + 25 * ROW - (288 - ROW) / 2));
    expect(rows[25]!.getAttribute('aria-checked')).toBe('true');
  });

  it('never runs off a short frame, and fits again when the frame resizes', async () => {
    stubLayout();
    switcherTop = 90;
    render(chrome({ tabs: THIRTY, activeId: 't0' }));
    fireEvent.click(screen.getByRole('button', { name: /Service 0/ }));
    const menu = await screen.findByRole('menu');
    expect(menu.style.maxHeight).toBe('78px');
    expect(menu.scrollTop).toBe(0);
    switcherTop = 500;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(menu.style.maxHeight).toBe('488px');
  });

  it('keeps the row the keys reach in view', async () => {
    stubLayout();
    switcherTop = 120;
    render(chrome({ tabs: THIRTY, activeId: 't0' }));
    fireEvent.click(screen.getByRole('button', { name: /Service 0/ }));
    const menu = await screen.findByRole('menu');
    const rows = await screen.findAllByRole('menuitemradio');
    expect(menu.scrollTop).toBe(0);
    act(() => rows[10]!.focus());
    // Row 10 (top 284, bottom 312) plus the 4 px pad, at the bottom of the 108 px view.
    expect(menu.scrollTop).toBe(PAD + 10 * ROW + ROW + PAD - 108);
    act(() => rows[1]!.focus());
    expect(menu.scrollTop).toBe(PAD + ROW - PAD);
  });
});
