// @vitest-environment jsdom
// The Quick Style bar's places (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): a phone's per page, a
// desktop's sidebar place, and a phone's Appearance rows.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  clearQuickStyleBarSlot,
  clearQuickStyleSidebarSlot,
  setQuickStyleBarSlot,
  setQuickStylePhoneRows,
  setQuickStyleSidebarSlot,
  useQuickStyleBarSlot,
  useQuickStylePhoneRows,
  useQuickStyleSidebarSlot,
} from './quick-style-bar-slots';
import { QuickStyleBarSlot } from '@/components/canvas/QuickStyleBarSlot';

afterEach(() => cleanup());

function Probe({ pageId, seen }: { pageId: string | null; seen: unknown[] }) {
  seen.push(useQuickStyleBarSlot(pageId));
  return null;
}

describe('quick-style-bar-slots', () => {
  it("registers a page's slot from its row, and drops it as it goes", () => {
    const seen: unknown[] = [];
    const { rerender, unmount } = render(
      <>
        <QuickStyleBarSlot pageId="p" />
        <Probe pageId="p" seen={seen} />
      </>,
    );
    const slot = seen.at(-1) as { el: HTMLElement };
    expect(slot.el.dataset.quickStyleBarSlot).toBe('');
    rerender(<Probe pageId="p" seen={seen} />);
    expect(seen.at(-1)).toBeNull();
    unmount();
  });

  it('gives no slot for no page', () => {
    const seen: unknown[] = [];
    render(<Probe pageId={null} seen={seen} />);
    expect(seen.at(-1)).toBeNull();
  });

  it("never drops a newer slot on an older one's cleanup", () => {
    const seen: unknown[] = [];
    const a = document.createElement('div');
    const b = document.createElement('div');
    render(<Probe pageId="q" seen={seen} />);
    act(() => {
      setQuickStyleBarSlot('q', { el: a });
      setQuickStyleBarSlot('q', { el: a });
      setQuickStyleBarSlot('q', { el: b });
      clearQuickStyleBarSlot('q', a);
    });
    expect((seen.at(-1) as { el: HTMLElement }).el).toBe(b);
    act(() => clearQuickStyleBarSlot('q', b));
    expect(seen.at(-1)).toBeNull();
  });

  it("keeps the desktop sidebar's place, never dropped by an older place's cleanup", () => {
    const seen: (HTMLElement | null)[] = [];
    function Sidebar() {
      seen.push(useQuickStyleSidebarSlot());
      return null;
    }
    render(<Sidebar />);
    expect(seen.at(-1)).toBeNull();
    const a = document.createElement('div');
    const b = document.createElement('div');
    act(() => setQuickStyleSidebarSlot(a));
    expect(seen.at(-1)).toBe(a);
    const count = seen.length;
    act(() => setQuickStyleSidebarSlot(a));
    expect(seen.length).toBe(count);
    act(() => {
      setQuickStyleSidebarSlot(b);
      clearQuickStyleSidebarSlot(a);
    });
    expect(seen.at(-1)).toBe(b);
    act(() => clearQuickStyleSidebarSlot(b));
    expect(seen.at(-1)).toBeNull();
  });

  it("keeps a phone's rows for one page, and takes them back only for that page", () => {
    const phones: ReturnType<typeof useQuickStylePhoneRows>[] = [];
    function Phone() {
      phones.push(useQuickStylePhoneRows());
      return null;
    }
    render(<Phone />);
    expect(phones.at(-1)).toBeNull();
    const open = () => {};
    act(() => setQuickStylePhoneRows('a', { pageId: 'a', rows: [], open }));
    expect(phones.at(-1)!.pageId).toBe('a');
    act(() => setQuickStylePhoneRows('b', { pageId: 'b', rows: [], open }));
    act(() => setQuickStylePhoneRows('a', null));
    expect(phones.at(-1)!.pageId).toBe('b');
    act(() => setQuickStylePhoneRows('b', null));
    expect(phones.at(-1)).toBeNull();
  });
});
