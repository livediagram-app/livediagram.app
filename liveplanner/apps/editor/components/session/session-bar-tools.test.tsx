// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveplanner/items';

// docs/specs/026-plan/session-tabs.md "The action bar": AI and Style move from the cluster into the bar while it is on
// screen, on a phone onto the "Moves to" line; Undo Last's label reads in full.

let phone = false;
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => phone,
}));

const { SessionActionBar, UndoLastChip } = await import('./SessionActionBar');
const { StandupActionBar } = await import('./standup/StandupActionBar');
const { SessionBarTools } = await import('./SessionBarTools');
const { useSessionBarToolsWiring } = await import('./useSessionBarToolsWiring');
const store = await import('./session-bar-tools');

const card = (id: string): Item => ({
  id,
  type: 'work',
  key: 7,
  rank: id,
  fields: { title: `Card ${id}`, status: 'backlog' },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: { id: 'p', name: 'P', color: '#000' },
  updatedBy: { id: 'p', name: 'P', color: '#000' },
});

const onAi = vi.fn();
const onStyle = vi.fn();
const offer = (ai = true, style = true, aiOpen = false) =>
  act(() => store.publishSessionBarTools({ ai, aiOpen, style }, { ai: onAi, style: onStyle }));

beforeEach(() => {
  phone = false;
  onAi.mockReset();
  onStyle.mockReset();
});
afterEach(() => {
  cleanup();
  store.resetSessionBarTools();
});

describe('the store', () => {
  it('notifies only when the offer changes, keeping the newest handlers either way', () => {
    const heard = vi.fn();
    const { result } = renderHook(() => {
      heard();
      return store.useSessionBarTools();
    });
    const renders = heard.mock.calls.length;
    offer();
    expect(result.current).toEqual({ ai: true, aiOpen: false, style: true });
    const after = heard.mock.calls.length;
    expect(after).toBeGreaterThan(renders);
    const later = vi.fn();
    act(() =>
      store.publishSessionBarTools({ ai: true, aiOpen: false, style: true }, { ai: later }),
    );
    expect(heard.mock.calls.length).toBe(after);
    const button = document.createElement('button');
    store.toggleSessionBarAi(button);
    expect(later).toHaveBeenCalledWith(button);
    expect(onAi).not.toHaveBeenCalled();
    // No Style handler now: a press does nothing.
    store.openSessionBarStyle();
    expect(onStyle).not.toHaveBeenCalled();
  });

  it('counts claims, so two bars swapping keep the tools', () => {
    const { result } = renderHook(() => store.useSessionBarClaimed());
    expect(result.current).toBe(false);
    const a = renderHook(() => store.useClaimSessionBarTools());
    const b = renderHook(() => store.useClaimSessionBarTools());
    expect(result.current).toBe(true);
    a.unmount();
    expect(result.current).toBe(true);
    b.unmount();
    expect(result.current).toBe(false);
  });
});

describe('the cluster’s wiring', () => {
  it('offers AI and Style on a Session tab and leaves them out of the cluster once a bar claims them', () => {
    const { result, rerender, unmount } = renderHook(
      (props: { on: boolean; onStyle?: (() => void) | undefined }) =>
        useSessionBarToolsWiring({ on: props.on, aiOpen: false, onAi, onStyle: props.onStyle }),
      {
        initialProps: { on: true, onStyle } as { on: boolean; onStyle?: (() => void) | undefined },
      },
    );
    const tools = renderHook(() => store.useSessionBarTools());
    expect(tools.result.current).toEqual({ ai: true, aiOpen: false, style: true });
    expect(result.current).toBe(false);
    const bar = renderHook(() => store.useClaimSessionBarTools());
    expect(result.current).toBe(true);
    // A Viewer has no Style handler: AI alone.
    rerender({ on: true, onStyle: undefined });
    expect(tools.result.current.style).toBe(false);
    // Off a Session tab (or in Zen) nothing is offered and the cluster keeps its own.
    rerender({ on: false, onStyle });
    expect(tools.result.current).toEqual(store.NO_SESSION_BAR_TOOLS);
    expect(result.current).toBe(false);
    rerender({ on: true, onStyle });
    unmount();
    expect(tools.result.current).toEqual(store.NO_SESSION_BAR_TOOLS);
    bar.unmount();
  });
});

describe('SessionBarTools', () => {
  it('draws nothing while nothing is offered', () => {
    const { container } = render(<SessionBarTools />);
    expect(container.innerHTML).toBe('');
  });

  it('at the bar’s end: AI and Style named, AI pressed while open, each opening its own', () => {
    offer(true, true, true);
    const under = vi.fn();
    render(
      <div onPointerDown={under}>
        <SessionBarTools />
      </div>,
    );
    const group = screen.getByRole('group', { name: 'Tab tools' });
    expect(group.dataset.sessionBarTools).toBe('end');
    expect(group.hasAttribute('data-dock-button')).toBe(true);
    const ai = screen.getByRole('button', { name: 'Open AI' });
    expect(ai.getAttribute('aria-expanded')).toBe('true');
    expect(ai.textContent).toBe('AI');
    expect(ai.className).toContain('bg-brand-50');
    fireEvent.click(ai);
    expect(onAi).toHaveBeenCalledWith(ai);
    const style = screen.getByRole('button', { name: 'Theme and canvas' });
    expect(style.dataset.tourId).toBe('canvas-theme');
    expect(style.textContent).toBe('Style');
    fireEvent.click(style);
    expect(onStyle).toHaveBeenCalledOnce();
    // A press on either never reaches the canvas or the page under it.
    fireEvent.pointerDown(ai);
    fireEvent.pointerDown(style);
    expect(under).not.toHaveBeenCalled();
  });

  it('on the line: small icon buttons, AI alone for a Viewer', () => {
    offer(true, false);
    render(<SessionBarTools placement="line" />);
    expect(screen.getByRole('group', { name: 'Tab tools' }).dataset.sessionBarTools).toBe('line');
    const ai = screen.getByRole('button', { name: 'Open AI' });
    expect(ai.textContent).toBe('');
    expect(ai.className).toContain('h-8');
    expect(ai.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Theme and canvas' })).toBeNull();
  });
});

describe('the action bars draw them', () => {
  const base = {
    sessionKind: 'refinement' as const,
    item: card('a'),
    decision: undefined,
    holderName: 'Sam',
    targetName: 'Ready',
    statusName: 'Backlog',
    timebox: null,
    onDecide: vi.fn(),
    onUndo: vi.fn(),
  };
  const claimed = () => renderHook(() => store.useSessionBarClaimed()).result;

  it('the facilitator’s bar ends in them after Refined, and claims them', () => {
    offer();
    const isClaimed = claimed();
    render(<SessionActionBar {...base} runs />);
    expect(isClaimed.current).toBe(true);
    const bar = screen.getByRole('group', { name: 'Session actions' });
    const buttons = Array.from(bar.querySelectorAll('button')).map(
      (b) => b.getAttribute('aria-label') ?? b.textContent,
    );
    expect(buttons.slice(-2)).toEqual(['Open AI', 'Theme and canvas']);
    expect(screen.getByRole('group', { name: 'Tab tools' }).dataset.sessionBarTools).toBe('end');
  });

  it('on a phone they end the "Moves to" line', () => {
    phone = true;
    offer();
    render(<SessionActionBar {...base} runs />);
    const tools = screen.getByRole('group', { name: 'Tab tools' });
    expect(tools.dataset.sessionBarTools).toBe('line');
    expect(tools.parentElement?.textContent).toContain('Moves to Ready');
  });

  it('a decided card’s bar and everyone else’s bar have them too', () => {
    offer();
    const { unmount } = render(
      <SessionActionBar
        {...base}
        runs
        decision={{ outcome: 'refined', by: 'Sam', at: 0 } as never}
      />,
    );
    expect(screen.getByRole('button', { name: 'Undo Outcome' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open AI' })).toBeTruthy();
    unmount();
    render(<SessionActionBar {...base} runs={false} />);
    expect(screen.getByRole('status').textContent).toBe('Sam is running this session');
    expect(screen.getByRole('button', { name: 'Theme and canvas' })).toBeTruthy();
  });

  const standup = {
    holderName: 'Sam',
    name: 'Ana',
    line: 'Ana · card 1 of 3',
    cardRef: 'WI-41',
    flagged: false,
    stage: 'doing',
    stages: ['doing', 'done'],
    statusName: (id: string) => id,
    doneBy: null,
    timebox: null,
    last: null,
    onBlocked: vi.fn(),
    onStage: vi.fn(),
    onDone: vi.fn(),
    onUndoDone: vi.fn(),
  };

  it('Stand-up’s bar: after Done, on the person line on a phone, and for everyone else', () => {
    offer();
    const first = render(<StandupActionBar {...standup} runs />);
    const bar = screen.getByRole('group', { name: 'Session actions' });
    const labels = Array.from(bar.querySelectorAll('button')).map(
      (b) => b.getAttribute('aria-label') ?? b.textContent,
    );
    expect(labels.slice(-2)).toEqual(['Open AI', 'Theme and canvas']);
    first.unmount();
    phone = true;
    const second = render(<StandupActionBar {...standup} runs />);
    expect(screen.getByRole('group', { name: 'Tab tools' }).parentElement?.textContent).toContain(
      'Ana · card 1 of 3',
    );
    second.unmount();
    render(<StandupActionBar {...standup} runs={false} />);
    expect(screen.getByRole('status').textContent).toBe('Sam is running this session');
    expect(screen.getByRole('button', { name: 'Open AI' })).toBeTruthy();
  });
});

describe('Undo Last’s chip', () => {
  it('pads its label to a full line rather than trimming it, so nothing is clipped', () => {
    render(<UndoLastChip last={{ label: 'Flagged T-1', onUndo: vi.fn() }} />);
    const chip = screen.getByRole('button', { name: 'Undo Flagged T-1' });
    const [label, undo] = Array.from(chip.querySelectorAll('span'));
    expect(label!.className).toContain('text-optical-line');
    expect(label!.className).toContain('truncate');
    expect(undo!.className).toContain('text-optical-line');
    expect(chip.innerHTML).not.toContain('text-optical-centre');
  });
});
