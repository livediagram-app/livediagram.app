// @vitest-environment jsdom
// Where the Quick Style sidebar sits on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): beside a
// docked Contents or in from the edge, below the Toolbar strip, and clear of what stands at the canvas's foot.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { contentsSidebarClearancePx } from '@liveworkspace/workbench/lib/contents-sidebar';
import { setQuickStyleLane, useQuickStyleSidebarSlot } from '@/lib/quick-style-bar-slots';
import { QuickStyleSidebarSlot } from './QuickStyleSidebarSlot';
import {
  QUICK_STYLE_SIDEBAR_EDGE,
  QUICK_STYLE_SIDEBAR_TOP_DROP,
  QUICK_STYLE_SIDEBAR_WIDTH,
  quickStyleSidebarBottom,
  quickStyleSidebarFoot,
  quickStyleSidebarLeft,
} from './quick-style-sidebar-place';

afterEach(cleanup);

const box = (left: number, top: number, right: number, bottom: number) =>
  ({
    left,
    top,
    right,
    bottom,
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  }) as DOMRect;
const canvas = box(0, 0, 1200, 800);

describe('quickStyleSidebarLeft', () => {
  it('sits beside a docked Contents, at its live width and scale, else in from the edge', () => {
    expect(quickStyleSidebarLeft(true, 1, 236)).toBe(contentsSidebarClearancePx(1, 236));
    expect(quickStyleSidebarLeft(true, 1.25, 300)).toBe(contentsSidebarClearancePx(1.25, 300));
    expect(quickStyleSidebarLeft(false, 1, 236)).toBe(QUICK_STYLE_SIDEBAR_EDGE);
  });

  it('is as wide as a colour row, its padding and border', () => {
    expect(QUICK_STYLE_SIDEBAR_WIDTH).toBe(266);
    // Level with a framed page's title bar, 20 px under the strip.
    expect(QUICK_STYLE_SIDEBAR_TOP_DROP).toBe(10);
  });
});

describe('quickStyleSidebarFoot', () => {
  const column = { left: 252, width: 266 };
  it('keeps the edge inset with nothing at the foot', () => {
    expect(quickStyleSidebarFoot(canvas, column, [])).toBe(QUICK_STYLE_SIDEBAR_EDGE);
  });

  it('stands above a panel or the bottom controls under its column, with a gap', () => {
    // The Map in the bottom-left corner, 160 px tall from 16 px up.
    expect(quickStyleSidebarFoot(canvas, column, [box(252, 624, 452, 784)])).toBe(176 + 12);
    // Two feet: the taller wins.
    expect(
      quickStyleSidebarFoot(canvas, column, [box(252, 624, 452, 784), box(400, 740, 900, 784)]),
    ).toBe(188);
  });

  it('ignores what stands beside its column, outside the canvas or has no size', () => {
    expect(quickStyleSidebarFoot(canvas, column, [box(700, 740, 1180, 784)])).toBe(12);
    expect(quickStyleSidebarFoot(canvas, column, [box(0, 740, 252, 784)])).toBe(12);
    expect(quickStyleSidebarFoot(canvas, column, [box(252, 820, 452, 900)])).toBe(12);
    expect(quickStyleSidebarFoot(canvas, column, [box(252, 700, 452, 700)])).toBe(12);
    expect(quickStyleSidebarFoot(canvas, column, [box(252, -100, 452, 0)])).toBe(12);
  });
});

describe('quickStyleSidebarBottom', () => {
  it('reads the feet around the slot in its chrome', () => {
    const host = document.createElement('div');
    host.getBoundingClientRect = () => canvas;
    const el = document.createElement('div');
    el.getBoundingClientRect = () => box(252, 70, 252, 788);
    const corner = document.createElement('div');
    corner.setAttribute('data-dock-corner', 'bottom-left');
    corner.getBoundingClientRect = () => box(252, 624, 452, 784);
    host.append(el, corner);
    document.body.append(host);
    expect(quickStyleSidebarBottom(el, 266)).toBe(188);
    host.remove();
    // Detached: nothing to read.
    expect(quickStyleSidebarBottom(document.createElement('div'), 266)).toBe(12);
  });
});

describe('QuickStyleSidebarSlot', () => {
  it('offers its place as it mounts, placed by its props, and takes it back as it goes', () => {
    const seen: (HTMLElement | null)[] = [];
    function Probe() {
      seen.push(useQuickStyleSidebarSlot());
      return null;
    }
    const host = document.createElement('div');
    host.getBoundingClientRect = () => canvas;
    document.body.append(host);
    const { unmount, rerender } = render(
      <>
        <QuickStyleSidebarSlot left={252} top={68} width={266} bottomLeftKey="" />
        <Probe />
      </>,
      { container: host },
    );
    const el = seen.at(-1)!;
    expect(el.dataset.quickStyleSidebarSlot).toBe('');
    expect(el.style.left).toBe('252px');
    expect(el.style.top).toBe('68px');
    expect(el.style.bottom).toBe('12px');
    expect(el.className).toContain('pointer-events-none');
    expect(el.style.width).toBe('266px');
    // The lane, only while this person's Quick Style can show.
    expect(el.hasAttribute('data-quick-style-lane')).toBe(false);
    act(() => setQuickStyleLane(true));
    expect(el.hasAttribute('data-quick-style-lane')).toBe(true);
    act(() => setQuickStyleLane(true));
    act(() => setQuickStyleLane(false));
    expect(el.hasAttribute('data-quick-style-lane')).toBe(false);
    // A Map docked in the bottom-left corner: measured again as the corner changes.
    const corner = document.createElement('div');
    corner.setAttribute('data-dock-corner', 'bottom-left');
    corner.getBoundingClientRect = () => box(0, 624, 452, 784);
    host.append(corner);
    el.getBoundingClientRect = () => box(252, 68, 252, 788);
    rerender(
      <>
        <QuickStyleSidebarSlot left={252} top={68} width={266} bottomLeftKey="minimap" />
        <Probe />
      </>,
    );
    expect(el.style.bottom).toBe('188px');
    // A window resize measures again.
    corner.getBoundingClientRect = () => box(0, 700, 452, 784);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(el.style.bottom).toBe('112px');
    unmount();
    render(<Probe />);
    expect(seen.at(-1)).toBeNull();
    host.remove();
  });
});
