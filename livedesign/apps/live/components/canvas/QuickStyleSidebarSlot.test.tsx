// @vitest-environment jsdom
// Where the Quick Style sidebar sits on a desktop (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): docked as
// Contents docks, flush beside a docked Contents or against the edge, from below the Toolbar strip to the canvas's foot.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setQuickStyleLane, useQuickStyleSidebarSlot } from '@/lib/quick-style-bar-slots';
import { QuickStyleSidebarSlot } from './QuickStyleSidebarSlot';
import {
  MODEL_PART_SIDEBAR_WIDTH,
  QUICK_STYLE_SIDEBAR_WIDTH,
  quickStyleLaneLeft,
  quickStyleSidebarFill,
  quickStyleSidebarLeft,
  quickStyleSidebarWidth,
} from './quick-style-sidebar-place';

afterEach(cleanup);

describe('quickStyleSidebarLeft', () => {
  it('sits flush against a docked Contents, at its live width and scale, else against the edge', () => {
    expect(quickStyleSidebarLeft(true, 1, 236)).toBe(236);
    expect(quickStyleSidebarLeft(true, 1.25, 300)).toBe(375);
    expect(quickStyleSidebarLeft(false, 1, 236)).toBe(0);
  });
});

describe('quickStyleSidebarWidth', () => {
  it('is a colour row wide, and the Part panel wide on a model page in focus', () => {
    expect(QUICK_STYLE_SIDEBAR_WIDTH).toBe(266);
    expect(quickStyleSidebarWidth(false)).toBe(QUICK_STYLE_SIDEBAR_WIDTH);
    expect(quickStyleSidebarWidth(true)).toBe(MODEL_PART_SIDEBAR_WIDTH);
  });
});

describe('quickStyleLaneLeft', () => {
  it('puts the left corner panels beside the sidebar, 12 px clear, at its width and scale', () => {
    expect(quickStyleLaneLeft(0, 1)).toBe(266 + 12);
    expect(quickStyleLaneLeft(236, 1, 300)).toBe(236 + 300 + 12);
    expect(quickStyleLaneLeft(0, 1.25, 300)).toBe(375 + 12);
  });
});

describe('quickStyleSidebarFill', () => {
  it('fills its place under the panels zoom: its design width, the height undone by the zoom', () => {
    expect(quickStyleSidebarFill(1)).toEqual({ width: 266, height: '100%' });
    expect(quickStyleSidebarFill(1.25, 300)).toEqual({ width: 300, height: '80%' });
  });
});

describe('QuickStyleSidebarSlot', () => {
  it('offers its place as it mounts, docked down to the foot, and takes it back as it goes', () => {
    const seen: (HTMLElement | null)[] = [];
    function Probe() {
      seen.push(useQuickStyleSidebarSlot());
      return null;
    }
    const { unmount } = render(
      <>
        <QuickStyleSidebarSlot left={236} top={68} width={266} />
        <Probe />
      </>,
    );
    const el = seen.at(-1)!;
    expect(el.dataset.quickStyleSidebarSlot).toBe('');
    expect(el.style.left).toBe('236px');
    expect(el.style.top).toBe('68px');
    expect(el.style.width).toBe('266px');
    expect(el.className).toContain('bottom-0');
    expect(el.className).toContain('pointer-events-none');
    // The lane, only while this person's Quick Style can show.
    expect(el.hasAttribute('data-quick-style-lane')).toBe(false);
    act(() => setQuickStyleLane(true));
    expect(el.hasAttribute('data-quick-style-lane')).toBe(true);
    act(() => setQuickStyleLane(false));
    expect(el.hasAttribute('data-quick-style-lane')).toBe(false);
    unmount();
    render(<Probe />);
    expect(seen.at(-1)).toBeNull();
  });
});
