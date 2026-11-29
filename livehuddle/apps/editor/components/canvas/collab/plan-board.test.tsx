// @vitest-environment jsdom
// docs/specs/009-elements/team-pieces.md "Plan Board": the board frames the plan only with this viewer's own access,
// shows a Locked Plan and never a word of the plan to anyone without it, and opens large on a press; Show This Board
// is an Editor's alone, and keeps no name.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ScreenFile, type ShapeElement } from '@livehuddle/document';
import type { LiveEmbedTicket } from '@liveworkspace/workbench/components/live-embed/live-embed-ticket';

const ticket = vi.hoisted(() => ({ answer: null as unknown as LiveEmbedTicket, asked: 0 }));
vi.mock('@liveworkspace/workbench/components/live-embed/live-embed-ticket', () => ({
  requestLiveEmbedTicket: async (): Promise<LiveEmbedTicket> => {
    ticket.asked++;
    return ticket.answer;
  },
}));
vi.mock('@liveworkspace/workbench/components/live-embed/useLiveEmbedSlot', () => ({
  useLiveEmbedSlot: (_ref: unknown, wanted: boolean) => wanted,
}));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ isSignedIn: true }),
}));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
let editor: unknown = null;
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => editor,
}));

import { PlanBoardFace, planBoardState } from './PlanBoardFace';
import { ScreenFileOverlayHost } from './ScreenFileOverlayHost';

// A name that must never show: the board stores none, and even one smuggled in is never drawn.
const SECRET = 'Secret Acquisition';
const FILE: ScreenFile = { liveItem: { app: 'liveplanner', itemId: 'P1' }, liveName: SECRET };
const board = (over: Partial<ShapeElement> = {}): ShapeElement => ({
  ...createShape('plan-board', 0, 0),
  id: 'pb',
  ...over,
});

beforeEach(() => {
  ticket.answer = { ok: true, ticket: 't.1', path: '/embed/workbench?d=P1', expiresAt: 1 };
  ticket.asked = 0;
  track.mockClear();
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(304);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(146);
});
afterEach(() => {
  cleanup();
  editor = null;
  vi.restoreAllMocks();
});

describe('planBoardState', () => {
  it('reads each frame state, never more', () => {
    expect(planBoardState(null, null)).toBe('empty');
    expect(planBoardState(FILE, null)).toBe('still');
    expect(planBoardState(FILE, { state: 'loading' })).toBe('still');
    expect(planBoardState(FILE, { state: 'live', src: 'x', ready: false, tab: null })).toBe(
      'still',
    );
    expect(planBoardState(FILE, { state: 'live', src: 'x', ready: true, tab: null })).toBe('live');
    expect(planBoardState(FILE, { state: 'no-access' })).toBe('locked');
    expect(planBoardState(FILE, { state: 'gone' })).toBe('gone');
    expect(planBoardState(FILE, { state: 'failed' })).toBe('failed');
  });
});

describe('the Plan Board on the wall', () => {
  it('says No Plan Yet and asks nothing with no plan chosen', () => {
    render(<PlanBoardFace element={board()} />);
    expect(screen.getByText('No Plan Yet')).toBeTruthy();
    expect(ticket.asked).toBe(0);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('frames the plan at the layout width, scaled to the board, inert', async () => {
    const { container } = render(<PlanBoardFace element={board(FILE)} />);
    await waitFor(() => expect(container.querySelector('iframe')).toBeTruthy());
    const frame = container.querySelector('iframe')!;
    expect(frame.style.width).toBe('800px');
    expect(frame.style.transform).toBe(`scale(${304 / 800})`);
    expect(frame.className).toContain('pointer-events-none');
    expect(container.textContent).not.toContain(SECRET);
  });

  it('shows a Locked Plan, no frame and no word of the plan, to a viewer without access', async () => {
    ticket.answer = { ok: false, reason: 'no-access' };
    const { container } = render(<PlanBoardFace element={board(FILE)} />);
    expect(await screen.findByText('Locked Plan')).toBeTruthy();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('[data-plan-board="locked"]')).toBeTruthy();
    expect(container.textContent).not.toContain(SECRET);
    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('says No Longer There for a deleted plan', async () => {
    ticket.answer = { ok: false, reason: 'gone' };
    render(<PlanBoardFace element={board(FILE)} />);
    expect(await screen.findByText('No Longer There')).toBeTruthy();
  });

  it('opens the plan large on a press and counts it once', async () => {
    render(<PlanBoardFace element={board(FILE)} />);
    const press = screen.getByRole('button', { name: 'Open the Plan Board' });
    fireEvent.pointerDown(press, { clientX: 0, clientY: 0, button: 0 });
    fireEvent.pointerUp(press, { clientX: 0, clientY: 0, button: 0 });
    fireEvent.click(press, { clientX: 0, clientY: 0 });
    await waitFor(() => expect(track).toHaveBeenCalledWith('Canvas', 'Used', 'PlanBoardOpen'));
    expect(track).toHaveBeenCalledTimes(1);
  });
});

describe("the Plan Board's overlay by role", () => {
  const say = (data: unknown) =>
    act(() => {
      const frame = document.querySelector('iframe')!;
      window.dispatchEvent(
        new MessageEvent('message', {
          data,
          origin: 'https://www.liveplanner.app',
          source: frame.contentWindow,
        }),
      );
    });
  beforeEach(() => {
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      host: 'www.livehuddle.app',
      origin: 'https://www.livehuddle.app',
    });
  });
  const ctx = (level: string, setPlanBoardSourceOf = vi.fn(), setScreenSourceOf = vi.fn()) => ({
    can: { level },
    activeTab: { elements: [board(FILE)] },
    setPlanBoardSourceOf,
    setScreenSourceOf,
  });
  const open = async () => {
    render(
      <ScreenFileOverlayHost elementId="pb" file={{ ...FILE, liveName: '' }} onClose={vi.fn()} />,
    );
    await waitFor(() => expect(document.querySelector('iframe')).toBeTruthy());
    await act(async () => {});
    say({ type: 'liveplanner:ready', v: 1, tabId: 't1', tabName: 'Board' });
    say({ type: 'liveplanner:tab', v: 1, tabId: 't2', tabName: 'Hiring' });
  };

  it("lets an Editor show the board they are on, through the Plan Board's own patch", async () => {
    const setPlan = vi.fn();
    const setScreen = vi.fn();
    editor = ctx('edit', setPlan, setScreen);
    await open();
    expect(screen.getAllByText('Plan Board').length).toBeGreaterThan(0);
    fireEvent.click(
      await screen.findByRole('button', { name: /Show This Board|On the Plan Board/ }),
    );
    expect(setPlan).toHaveBeenCalledWith('pb', expect.objectContaining({ kind: 'file' }));
    expect(setScreen).not.toHaveBeenCalled();
  });

  it('offers a Participant and a Viewer no Show This Board', async () => {
    for (const level of ['participate', 'view']) {
      editor = ctx(level);
      await open();
      expect(
        screen.queryByRole('button', { name: /Show This Board|On the Plan Board/ }),
      ).toBeNull();
      cleanup();
    }
  });
});
