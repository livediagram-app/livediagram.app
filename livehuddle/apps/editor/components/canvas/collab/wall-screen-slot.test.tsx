// @vitest-environment jsdom
// docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page" (Work Tracker 1537, 1538): in Real 3D a
// Plan Board's and a Screen's face is laid on its wall as a page in the layer under the scene, showing what the flat
// face shows (the frame, the title card, a lock), and nothing of a plan to anyone who can't open it.
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ScreenFile, type ShapeElement } from '@livehuddle/document';
import type { LiveEmbedTicket } from '@liveworkspace/workbench/components/live-embed/live-embed-ticket';
import { readSlot, wallScreenHost } from '@/lib/real-3d/wall-screens';

const ticket = vi.hoisted(() => ({ answer: null as unknown as LiveEmbedTicket }));
vi.mock('@liveworkspace/workbench/components/live-embed/live-embed-ticket', () => ({
  requestLiveEmbedTicket: async (): Promise<LiveEmbedTicket> => ticket.answer,
}));
vi.mock('@liveworkspace/workbench/components/live-embed/useLiveEmbedSlot', () => ({
  useLiveEmbedSlot: (_ref: unknown, wanted: boolean) => wanted,
}));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ isSignedIn: true }),
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useOptionalEditorContext: () => null }));

import { AppBoardFace } from './AppBoardFace';
import { ScreenFileFace } from './ScreenFileFace';
import { WallScreenSlot } from './WallScreenSlot';

const SECRET = 'Secret Acquisition';
const PLAN: ScreenFile = { liveItem: { app: 'liveplanner', itemId: 'P1' }, liveName: SECRET };
const DIAGRAM: ScreenFile = {
  liveItem: { app: 'livediagram', itemId: 'D1' },
  liveName: 'Architecture',
};
const OK: LiveEmbedTicket = { ok: true, ticket: 't', path: '/embed/workbench?d=P1', expiresAt: 1 };
const board = (): ShapeElement => ({ ...createShape('plan-board', 0, 0), id: 'pb', ...PLAN });

let host: HTMLDivElement;
beforeEach(() => {
  ticket.answer = OK;
  host = document.createElement('div');
  document.body.appendChild(host);
  act(() => wallScreenHost.set(host));
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(304);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(146);
});
afterEach(() => {
  cleanup();
  act(() => wallScreenHost.set(null));
  host.remove();
  vi.restoreAllMocks();
});

const slotOf = (id: string) => host.querySelector<HTMLElement>(`[data-wall-screen="${id}"]`);

describe('WallScreenSlot', () => {
  it('portals its page into the layer, hidden until the scene lays it on its face', () => {
    render(
      <WallScreenSlot elementId="s1" width={1280} show={false} background="#000">
        <span>page</span>
      </WallScreenSlot>,
    );
    const slot = slotOf('s1')!;
    expect(slot.textContent).toBe('page');
    expect(slot.className).toContain('invisible');
    expect(readSlot(slot)).toEqual({ id: 's1', width: 1280, show: false });
  });

  it('draws nothing without a scene, or without an element to lie on', () => {
    act(() => wallScreenHost.set(null));
    const { container } = render(
      <WallScreenSlot elementId="s1" width={800} show background="#fff">
        <span>page</span>
      </WallScreenSlot>,
    );
    expect(container.textContent).toBe('');
    cleanup();
    act(() => wallScreenHost.set(host));
    render(
      <WallScreenSlot elementId={undefined} width={800} show background="#fff">
        <span>page</span>
      </WallScreenSlot>,
    );
    expect(host.childElementCount).toBe(0);
  });

  it('draws nothing when rendered ahead of the page (no layer there)', () => {
    expect(
      renderToString(
        <WallScreenSlot elementId="s1" width={800} show background="#fff">
          <span>page</span>
        </WallScreenSlot>,
      ),
    ).toBe('');
  });
});

describe('readSlot', () => {
  it('reads only a slot with an element and a width', () => {
    const node = document.createElement('div');
    expect(readSlot(node)).toBeNull();
    node.setAttribute('data-wall-screen', 'x');
    node.setAttribute('data-wall-screen-width', '0');
    expect(readSlot(node)).toBeNull();
    node.setAttribute('data-wall-screen-width', '800');
    node.setAttribute('data-wall-show', '');
    expect(readSlot(node)).toEqual({ id: 'x', width: 800, show: true });
  });
});

describe('a Plan Board on its 3D wall', () => {
  it('lays the live frame on the wall, never on the hidden flat face, shown once it is ready', async () => {
    const { container } = render(<AppBoardFace element={board()} />);
    await waitFor(() => expect(slotOf('pb')?.querySelector('iframe')).toBeTruthy());
    expect(container.querySelector('iframe')).toBeNull();
    const slot = slotOf('pb')!;
    expect(readSlot(slot)).toEqual({ id: 'pb', width: 800, show: false });
    expect(slot.querySelector('iframe')!.className).toContain('pointer-events-none');
  });

  // live-embeds.md "Laid out by its frame" and "Its theme": the board's 800 px, never a touch phone's list, and the
  // plan's light theme in any light, as the whiteboard is white.
  it('asks the plan to lay out by its frame, in the light theme whatever the page', async () => {
    document.documentElement.classList.add('dark');
    render(<AppBoardFace element={board()} />);
    await waitFor(() => expect(slotOf('pb')?.querySelector('iframe')).toBeTruthy());
    const frame = slotOf('pb')!.querySelector('iframe')!;
    const src = new URL(frame.getAttribute('src')!);
    expect(src.searchParams.get('layout')).toBe('frame');
    const posted: unknown[] = [];
    vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(
      ((message: unknown) => void posted.push(message)) as typeof window.postMessage,
    );
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: { type: 'liveplanner:hello', v: 1 },
          origin: src.origin,
          source: frame.contentWindow,
        }),
      );
    });
    expect(posted).toContainEqual({ type: 'liveplanner:theme', v: 1, colourScheme: 'light' });
    document.documentElement.classList.remove('dark');
  });

  it('shows the still and Locked Plan to a viewer without access, never the plan', async () => {
    ticket.answer = { ok: false, reason: 'no-access' };
    render(<AppBoardFace element={board()} />);
    await waitFor(() => expect(slotOf('pb')).toBeTruthy());
    const slot = slotOf('pb')!;
    expect(readSlot(slot)?.show).toBe(true);
    expect(slot.textContent).toContain('Locked Plan');
    expect(slot.textContent).not.toContain(SECRET);
    expect(slot.querySelector('iframe')).toBeNull();
  });

  it('says why after a failure, and lays the app logo with no plan', async () => {
    ticket.answer = { ok: false, reason: 'gone' };
    render(<AppBoardFace element={board()} />);
    await waitFor(() => expect(slotOf('pb')?.textContent).toContain('No Longer There'));
    cleanup();
    render(<AppBoardFace element={{ ...createShape('plan-board', 0, 0), id: 'empty' }} />);
    // No plan chosen: the liveplanner logo, laid on the board's face as the idle Screen's is (app-boards.md).
    expect(slotOf('empty')?.textContent).toBe('liveplanner');
    expect(readSlot(slotOf('empty')!)).toEqual({ id: 'empty', width: 800, show: true });
  });
});

describe('a Screen on its 3D wall', () => {
  it('lays its title card and the live frame on its glass, at the glass’s proportions', async () => {
    const { container } = render(
      <ScreenFileFace file={DIAGRAM} inRoom paused={false} elementId="s1" />,
    );
    await waitFor(() => expect(slotOf('s1')?.querySelector('iframe')).toBeTruthy());
    const slot = slotOf('s1')!;
    expect(readSlot(slot)).toEqual({ id: 's1', width: 1280, show: true });
    expect(slot.textContent).toContain('Architecture');
    // Laid out by its 1280 px, even on a touch phone (live-embeds.md "Laid out by its frame").
    expect(new URL(slot.querySelector('iframe')!.src).searchParams.get('layout')).toBe('frame');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('shows the title card with No Access, and no frame, without access', async () => {
    ticket.answer = { ok: false, reason: 'no-access' };
    render(<ScreenFileFace file={DIAGRAM} inRoom paused={false} elementId="s1" />);
    await waitFor(() => expect(slotOf('s1')?.textContent).toContain('No Access'));
    expect(slotOf('s1')!.querySelector('iframe')).toBeNull();
  });

  it('keeps to its flat panel when it is not told which Screen it is on', async () => {
    const { container } = render(<ScreenFileFace file={DIAGRAM} inRoom paused={false} />);
    await waitFor(() => expect(container.querySelector('iframe')).toBeTruthy());
    expect(host.childElementCount).toBe(0);
  });
});
