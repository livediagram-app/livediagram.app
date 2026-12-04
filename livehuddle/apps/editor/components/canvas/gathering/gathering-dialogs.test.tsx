// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, idlePlay, type ElementDelta, type ShapeElement } from '@livehuddle/document';

// docs/specs/009-elements/gathering-pieces.md "Chess Table", "Karaoke Mic", "Balloons", "Share roles": the Board, Sing
// and Message modals send their acts signed with your key, and a Viewer only watches.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const ctx = vi.hoisted(() => ({
  level: 'participate' as 'edit' | 'participate' | 'view',
  apply: vi.fn<(id: string, delta: ElementDelta) => void>(),
  seat: 0 as number | null,
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({
    can: { level: ctx.level },
    participating: ctx.level === 'participate',
    adderKey: 'key-a',
    selfParticipant: { id: 'p1', name: 'Ann', color: '#f00' },
    applyElementDelta: ctx.apply,
  }),
}));
vi.mock('@/lib/table-games/table-game-scene', () => ({
  useGameSeats: () =>
    [0, 1].map((i) =>
      i === ctx.seat ? { id: 'p1', name: 'Ann', color: '#f00', self: true } : null,
    ),
}));

import ChessBoardDialog from './ChessBoardDialog';
import KaraokeDialog from './KaraokeDialog';
import BalloonsMessageDialog from './BalloonsMessageDialog';

const el = (kind: 'chess-table' | 'karaoke-mic' | 'balloons'): ShapeElement => ({
  ...createShape(kind, 0, 0),
  id: kind,
});
const square = (sq: string) => document.querySelector<HTMLButtonElement>(`[data-square="${sq}"]`)!;

/** Each act sent, in order. */
const calls = () =>
  ctx.apply.mock.calls as [string, Extract<ElementDelta, { kind: 'piece-play' }>][];

afterEach(() => {
  cleanup();
  ctx.apply.mockReset();
  ctx.level = 'participate';
  ctx.seat = 0;
});

describe('the Board', () => {
  it('marks a piece’s legal moves and plays one, signed with your key', () => {
    render(<ChessBoardDialog element={el('chess-table')} onClose={() => {}} />);
    fireEvent.click(square('e2'));
    expect(square('e4').getAttribute('aria-label')).toBe('e4, empty, a legal move');
    expect(square('e5').getAttribute('aria-label')).toBe('e5, empty');
    fireEvent.click(square('e4'));
    expect(ctx.apply).toHaveBeenCalledWith('chess-table', {
      kind: 'piece-play',
      act: expect.objectContaining({
        do: 'board-move',
        move: 'e2e4',
        ply: 0,
        by: 'key-a',
        name: 'Ann',
      }),
    });
  });

  // QA 2026-11-30: your side read "You (seated)" until your first move, then your own name.
  it('names your side You before and after your first move', () => {
    const { unmount } = render(<ChessBoardDialog element={el('chess-table')} onClose={() => {}} />);
    expect(screen.getByText(/You \(seated\)|Ann \(seated\)/)).toBeTruthy();
    unmount();
    // Your first move claimed White under your key.
    const idle = idlePlay('chess-table');
    if (idle.piece !== 'board') throw new Error('a board');
    const played = { ...idle, game: { ...idle.game, white: { by: 'key-a', name: 'Ann' } } };
    render(
      <ChessBoardDialog element={{ ...el('chess-table'), piecePlay: played }} onClose={() => {}} />,
    );
    const sides = Array.from(document.querySelectorAll('span.truncate'), (e) => e.textContent);
    expect(sides).toContain('White You');
    expect(sides.join(' ')).not.toMatch(/Ann/);
  });

  it('offers a Viewer no moves, no Resign and no New Game', () => {
    ctx.level = 'view';
    render(<ChessBoardDialog element={el('chess-table')} onClose={() => {}} />);
    fireEvent.click(square('e2'));
    expect(square('e4').getAttribute('aria-label')).toBe('e4, empty');
    expect(screen.queryByRole('button', { name: 'Resign' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New Draughts' })).toBeNull();
    expect(screen.getByText(/Watching/)).toBeTruthy();
  });

  it('resigns for your seat and starts draughts', () => {
    render(<ChessBoardDialog element={el('chess-table')} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Resign' }));
    expect(calls()[0]![1].act).toMatchObject({
      do: 'board-resign',
      side: 'white',
      by: 'key-a',
    });
    fireEvent.click(screen.getByRole('button', { name: 'New Draughts' }));
    expect(calls()[1]![1].act).toMatchObject({
      do: 'board-new',
      rules: 'draughts',
      by: 'key-a',
    });
  });
});

describe('Sing', () => {
  it('starts a picked song signed with your key', () => {
    render(<KaraokeDialog element={el('karaoke-mic')} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(calls()[0]![1].act).toMatchObject({
      do: 'karaoke-sing',
      by: 'key-a',
      song: { title: 'Happy Birthday to You' },
    });
  });

  it('starts your own lyrics, and a Viewer cannot start', () => {
    render(<KaraokeDialog element={el('karaoke-mic')} onClose={() => {}} />);
    fireEvent.click(screen.getByLabelText('Your own lyrics'));
    const start = screen.getByRole<HTMLButtonElement>('button', { name: 'Start' });
    expect(start.disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: /Lyrics/ }), {
      target: { value: 'One\n\nTwo' },
    });
    fireEvent.click(start);
    expect(calls()[0]![1].act).toMatchObject({
      song: { title: 'My Song', lines: ['One', 'Two'] },
    });
    cleanup();
    ctx.level = 'view';
    render(<KaraokeDialog element={el('karaoke-mic')} onClose={() => {}} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Start' }).disabled).toBe(true);
  });
});

describe('the Balloons’ message', () => {
  it('is an Editor’s to set', () => {
    ctx.level = 'edit';
    render(<BalloonsMessageDialog element={el('balloons')} onClose={() => {}} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' Happy Birthday Sam! ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls()[0]![1]).toEqual({
      kind: 'piece-play',
      act: { do: 'celebrate-message', message: 'Happy Birthday Sam!' },
    });
    cleanup();
    ctx.level = 'participate';
    render(<BalloonsMessageDialog element={el('balloons')} onClose={() => {}} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(true);
  });
});
