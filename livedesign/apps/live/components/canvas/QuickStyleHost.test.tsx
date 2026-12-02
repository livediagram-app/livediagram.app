// @vitest-environment jsdom
// The Quick Style host keeps the sidebar's lane (docs/specs/008-canvas/quick-style-panel.md "It never moves the
// canvas"): held while this person's Quick Style can show, given up when it is put away or the tab is not theirs to
// style; a menu open (`hidden`) hides the bar but keeps the lane, so the view never moves for it.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuickStyleDeps } from '@/hooks/canvas/useQuickStyle';
import { useQuickStyleLane } from '@/lib/quick-style-bar-slots';
import { QuickStyleHost } from './QuickStyleHost';

const bar = vi.fn();
vi.mock('@/lib/editor-deferred-code', () => ({
  QuickStyleBar: (props: { hidden: boolean }) => {
    bar(props.hidden);
    return null;
  },
}));
vi.mock('@/hooks/canvas/useQuickStyle', () => ({ useQuickStyle: () => ({ view: null }) }));
vi.mock('@liveworkspace/workbench/hooks/canvas/useSelectionStore', () => ({
  useSelectionOf: () => [],
}));
vi.mock('@/lib/current-page-kind', () => ({ useCurrentPageId: () => null }));

afterEach(cleanup);

const lanes: boolean[] = [];
function Lane() {
  lanes.push(useQuickStyleLane());
  return null;
}
const deps = (editsBlocked: boolean) =>
  ({ editsBlocked, activeTab: { elements: [] }, pages: [] }) as unknown as QuickStyleDeps;

describe('QuickStyleHost', () => {
  it('holds the lane while Quick Style can show, through a menu, and gives it up otherwise', () => {
    const { rerender, unmount } = render(
      <>
        <Lane />
        <QuickStyleHost deps={deps(false)} hidden={false} />
      </>,
    );
    expect(lanes.at(-1)).toBe(true);
    rerender(
      <>
        <Lane />
        <QuickStyleHost deps={deps(false)} hidden />
      </>,
    );
    expect(lanes.at(-1)).toBe(true);
    expect(bar).toHaveBeenLastCalledWith(true);
    rerender(
      <>
        <Lane />
        <QuickStyleHost deps={deps(false)} off hidden={false} />
      </>,
    );
    expect(lanes.at(-1)).toBe(false);
    expect(bar).toHaveBeenLastCalledWith(true);
    // A Viewer, a locked tab, Inspect.
    rerender(
      <>
        <Lane />
        <QuickStyleHost deps={deps(true)} hidden={false} />
      </>,
    );
    expect(lanes.at(-1)).toBe(false);
    rerender(
      <>
        <Lane />
        <QuickStyleHost deps={deps(false)} hidden={false} />
      </>,
    );
    expect(lanes.at(-1)).toBe(true);
    unmount();
    render(<Lane />);
    expect(lanes.at(-1)).toBe(false);
  });
});
