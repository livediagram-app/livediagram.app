// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { anyModalOpen } from '@liveworkspace/workbench/lib/modal-guard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const editor = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => editor.value,
}));
const reduced = vi.hoisted(() => ({ on: false }));
vi.mock('@livehuddle/ui', async (actual) => ({
  ...(await actual<typeof import('@livehuddle/ui')>()),
  useMediaQuery: () => reduced.on,
  prefersReducedMotion: () => reduced.on,
}));

import { receiveGameOp } from '@/lib/table-games/table-game-inbox';
import { setTableGameScene, type SceneSignal } from '@/lib/table-games/table-game-scene';
import type { GameSeatSource } from '@/lib/table-games/game-seats';
import { PONG } from '@/lib/table-games/ping-pong';
import { isPieceControlPress } from '@/lib/piece-control';
import { PingPongGame } from './PingPongGame';
import { panelHint, panelSubtitle, waitingText } from './PingPongPanel';
import { useSocialPieces } from './useSocialPieces';
import { eachFrameEnd } from '../real-3d/frame-end';

// docs/specs/009-elements/social-pieces.md "The game panel", "Share roles": the table's bubble and its game panel, the
// way the Real 3D Space plays the table, as one screen sees them.

const table = (): ShapeElement => ({ ...createShape('ping-pong-table', 0, 0), id: 'table' });
const me = (seat: number | null, plays = true): GameSeatSource => ({
  id: 'me',
  name: 'Me',
  color: '#ef4444',
  seatedOn: seat === null ? null : 'table',
  seat,
  plays,
});
const ann: GameSeatSource = {
  id: 'ann',
  name: 'Ann',
  color: '#3b82f6',
  seatedOn: 'table',
  seat: 1,
  plays: true,
};
const bob: GameSeatSource = { ...ann, id: 'bob', name: 'Bob', seat: 0 };
const ready = (from: string, seat: number) =>
  act(() =>
    receiveGameOp(from, { kind: 'game-input', tabId: 't', pieceId: 'table', seat, axis: 0.5 }),
  );

let sent: SceneSignal[] = [];
function seat(sources: GameSeatSource[]) {
  act(() =>
    setTableGameScene({ tabId: 't', selfId: 'me', sources, send: (op) => void sent.push(op) }),
  );
}
function frames(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}
function asRole(level: 'edit' | 'participate' | 'view') {
  editor.value = { can: { level } };
}

// Your feet beside the table, as the characters' layer reports them (useSocialPieces).
function Feet({ at }: { at: { x: number; y: number } | null }) {
  useSocialPieces({ active: true, feet: at, elements: [table()] });
  return null;
}

const bubble = () => document.querySelector<HTMLButtonElement>('[data-pong-press]');
const panel = () => screen.getByRole('dialog', { name: 'Ping-Pong' });
const seatText = (seat: 0 | 1) =>
  within(panel()).getByText((_, el) => el?.getAttribute('data-pong-seat') === String(seat))
    .textContent;
const panelPaddle = (seat: 0 | 1) =>
  panel().querySelector(`[data-pong-paddle="${seat}"]`)!.getAttribute('transform');

beforeEach(() => {
  sent = [];
  reduced.on = false;
  asRole('participate');
  vi.useFakeTimers({
    toFake: [
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'setInterval',
      'clearInterval',
    ],
  });
});
afterEach(() => {
  cleanup();
  act(() => setTableGameScene(null));
  vi.useRealTimers();
  editor.value = null;
});

describe('the table’s bubble', () => {
  it('shows nothing away from the table', () => {
    seat([me(null), ann]);
    render(<PingPongGame element={table()} />);
    expect(bubble()).toBeNull();
  });

  it('reads Play Ping-Pong while you sit to play, a press of its own that opens the panel', () => {
    seat([me(0)]);
    render(<PingPongGame element={table()} />);
    const press = bubble()!;
    expect(press.getAttribute('aria-label')).toBe('Play Ping-Pong');
    expect(isPieceControlPress(press)).toBe(true);
    fireEvent.click(press);
    expect(panel()).toBeTruthy();
    expect(anyModalOpen()).toBe(true);
    // The bubble gives way while the panel is open.
    expect(bubble()).toBeNull();
  });

  it('reads Watch Ping-Pong while you stand at the table, and Enter opens the panel', () => {
    seat([me(null), ann]);
    const feet = render(<Feet at={{ x: 92, y: 50 }} />);
    render(<PingPongGame element={table()} />);
    expect(bubble()!.getAttribute('aria-label')).toBe('Watch Ping-Pong');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(panel()).toBeTruthy();
    feet.unmount();
  });
});

describe('the game panel', () => {
  it('opens with its hero header and the seats: You, and Waiting for the empty end', () => {
    seat([me(0)]);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    expect(panel().querySelector('[data-dialog-hero="ping-pong"]')).not.toBeNull();
    expect(within(panel()).getByRole('heading', { name: 'Ping-Pong' })).toBeTruthy();
    expect(within(panel()).getByText('Two players, first to 11')).toBeTruthy();
    expect(seatText(0)).toBe('You');
    expect(seatText(1)).toBe('Waiting');
    expect(within(panel()).getByRole('status').textContent).toBe('Waiting for a Second Player');
    // No ball and no loop with a seat empty.
    expect(panel().querySelector('[data-pong-paddle="1"]')).toBeNull();
    expect(sent).toEqual([]);
  });

  it('plays the table’s one game: Ready, the serve, the score, the ball drawn in the panel', () => {
    seat([me(0), ann]);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    frames(50);
    ready('ann', 1);
    expect(within(panel()).getByRole('status').textContent).toBe('Ready');
    expect(within(panel()).getByText('You vs Ann')).toBeTruthy();
    expect(seatText(1)).toBe('Ann');
    frames(PONG.servePauseMs + 100);
    const serves = sent.filter((o) => o.kind === 'game-event' && o.event === 'serve');
    // One session behind both drawings: one serve, never two.
    expect(serves).toHaveLength(1);
    const score = within(panel()).getByRole('status');
    expect(score.getAttribute('data-pong-score')).toBe('0-0');
    expect(score.textContent).toContain('Me 0, Ann 0');
    const ball = panel().querySelector('[data-pong-ball]')!;
    expect(ball.getAttribute('transform')).not.toBe('translate(-999 -999)');
  });

  it('is your paddle’s control: the pointer over its table and W/S move it, the modal guard notwithstanding', () => {
    seat([me(0), ann]);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    frames(50);
    ready('ann', 1);
    const control = panel().querySelector('[data-pong-control]')!;
    const svg = panel().querySelector('svg[data-pong]')!;
    svg.getBoundingClientRect = () => ({ top: 0, height: 118, left: 0, width: 208 }) as DOMRect;
    fireEvent.pointerDown(control, { clientY: 100, pointerId: 1 });
    frames(20);
    const low = panelPaddle(0);
    fireEvent.pointerMove(control, { clientY: 20 });
    frames(20);
    expect(panelPaddle(0)).not.toBe(low);
    // The keys move it while the panel holds the keyboard.
    const before = panelPaddle(0);
    fireEvent.keyDown(window, { key: 's' });
    frames(200);
    fireEvent.keyUp(window, { key: 's' });
    expect(panelPaddle(0)).not.toBe(before);
    expect(
      within(panel()).getByText('Move your paddle over the table, or with W and S'),
    ).toBeTruthy();
  });

  it('gives a watcher no control and the line to sit down', () => {
    seat([me(null), bob, ann]);
    const feet = render(<Feet at={{ x: 92, y: 50 }} />);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    ready('ann', 1);
    ready('bob', 0);
    expect(within(panel()).getByRole('status').textContent).toBe('Ready');
    expect(panel().querySelector('[data-pong-control]')).toBeNull();
    expect(seatText(0)).toBe('Bob');
    expect(within(panel()).getByText('Sit at an end of the table to play')).toBeTruthy();
    fireEvent.keyDown(window, { key: 's' });
    frames(200);
    expect(sent).toEqual([]);
    feet.unmount();
  });

  it('a Viewer sitting watches: their seat counts as Waiting, no control, the Viewers line', () => {
    asRole('view');
    seat([me(0, false), ann]);
    const feet = render(<Feet at={{ x: 10, y: 80 }} />);
    render(<PingPongGame element={table()} />);
    expect(bubble()!.getAttribute('aria-label')).toBe('Watch Ping-Pong');
    fireEvent.click(bubble()!);
    expect(seatText(0)).toBe('Waiting');
    expect(seatText(1)).toBe('Ann');
    expect(panel().querySelector('[data-pong-control]')).toBeNull();
    expect(within(panel()).getByText('Viewers Watch the Game')).toBeTruthy();
    frames(2_000);
    expect(sent).toEqual([]);
    feet.unmount();
  });

  it('closes with Escape or Close and keeps you sitting: the bubble opens it again', () => {
    seat([me(0), ann]);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(anyModalOpen()).toBe(false);
    fireEvent.click(bubble()!);
    fireEvent.click(within(panel()).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bubble()!.getAttribute('aria-label')).toBe('Play Ping-Pong');
  });

  it('holds the Space’s scene still behind it while open, and lets it draw again once closed', () => {
    seat([me(0), ann]);
    const run = vi.fn(() => true);
    const loop = eachFrameEnd(run);
    render(<PingPongGame element={table()} />);
    frames(50);
    const drawn = run.mock.calls.length;
    expect(drawn).toBeGreaterThan(0);
    fireEvent.click(bubble()!);
    frames(200);
    const held = run.mock.calls.length;
    frames(500);
    expect(run.mock.calls.length).toBe(held);
    fireEvent.keyDown(document, { key: 'Escape' });
    frames(200);
    expect(run.mock.calls.length).toBeGreaterThan(held);
    loop.stop();
  });

  it('under reduced motion keeps the score only, with no ball or control', () => {
    reduced.on = true;
    seat([me(0), ann]);
    render(<PingPongGame element={table()} />);
    fireEvent.click(bubble()!);
    expect(panel().querySelector('[data-pong-ball]')).toBeNull();
    expect(panel().querySelector('[data-pong-control]')).toBeNull();
    expect(
      within(panel()).getByText('Motion is reduced, so this screen keeps the score only'),
    ).toBeTruthy();
  });
});

describe('the panel’s words', () => {
  const p = (name: string, self = false) => ({ id: name, name, color: '#000', self });
  it('names who plays, or how a game is won', () => {
    expect(panelSubtitle([p('Ann'), p('Bo', true)])).toBe('Ann vs You');
    expect(panelSubtitle([p('Ann'), null])).toBe('Two players, first to 11');
    expect(waitingText([p('Ann'), null])).toBe('Waiting for a Second Player');
    expect(waitingText([null, null])).toBe('Waiting for Players');
    expect(waitingText([p('Ann'), p('Bo')])).toBe('Waiting for Players');
  });
  it('says the one line for each kind of person', () => {
    expect(panelHint({ mine: false, moving: true, viewer: true })).toBe('Viewers Watch the Game');
    expect(panelHint({ mine: false, moving: true, viewer: false })).toMatch(/^Sit at an end/);
    expect(panelHint({ mine: true, moving: false, viewer: false })).toMatch(/^Motion is reduced/);
    expect(panelHint({ mine: true, moving: true, viewer: false })).toMatch(/^Move your paddle/);
  });
});
