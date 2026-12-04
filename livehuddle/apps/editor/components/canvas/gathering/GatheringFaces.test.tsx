// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type ElementDelta, type ShapeElement } from '@livehuddle/document';

// docs/specs/009-elements/gathering-pieces.md "Share roles": the pills each role sees on the gathering pieces, and the
// acts their presses send.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useOptionalEditorContext: () => null }));

import { setTimerPieceControls } from '@/lib/timer-piece-controls';
import { setMicHolders } from '@/lib/gathering/mic-holders';
import { GatheringFace, hasGatheringFace } from './GatheringFaces';

type Role = 'edit' | 'participate' | 'view';
function asRole(role: Role) {
  const sent: { id: string; delta: ElementDelta }[] = [];
  setTimerPieceControls({
    takePart: role !== 'view',
    edits: role === 'edit',
    send: (id, delta) => sent.push({ id, delta }),
  });
  return sent;
}
const piece = (
  kind: 'chess-table' | 'balloons' | 'karaoke-mic' | 'garden-bed',
  extra = {},
): ShapeElement => ({ ...createShape(kind, 0, 0), id: kind, ...extra });
const pill = (name: RegExp) => screen.queryByRole('button', { name });

afterEach(() => {
  cleanup();
  setTimerPieceControls(null);
  act(() => setMicHolders(new Map()));
});

describe('the gathering faces', () => {
  it('are the four gathering kinds', () => {
    for (const k of ['chess-table', 'balloons', 'karaoke-mic', 'garden-bed'])
      expect(hasGatheringFace(k)).toBe(true);
    expect(hasGatheringFace('jukebox')).toBe(false);
  });

  it('opens the board pill for every role, spectators included', () => {
    for (const role of ['edit', 'participate', 'view'] as const) {
      asRole(role);
      render(<GatheringFace element={piece('chess-table')} />);
      expect(pill(/Open the board: Chess/), role).toBeTruthy();
      cleanup();
    }
  });

  it('shows Celebrate to an Editor and a Participant, the Message to an Editor alone, nothing to a Viewer', () => {
    const sent = asRole('edit');
    render(<GatheringFace element={piece('balloons')} />);
    expect(pill(/message/i)).toBeTruthy();
    fireEvent.click(pill(/Celebrate/)!);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.delta).toMatchObject({ kind: 'piece-play', act: { do: 'celebrate' } });
    cleanup();
    asRole('participate');
    render(<GatheringFace element={piece('balloons')} />);
    expect(pill(/Celebrate/)).toBeTruthy();
    expect(pill(/message/i)).toBeNull();
    cleanup();
    asRole('view');
    const { container } = render(<GatheringFace element={piece('balloons')} />);
    expect(container.querySelector('button')).toBeNull();
  });

  it('holds Celebrate for ten seconds after a burst', () => {
    asRole('participate');
    const burst = { piecePlay: { piece: 'balloons', seq: 1, at: Date.now(), ids: ['x'] } };
    render(<GatheringFace element={piece('balloons', burst)} />);
    expect((pill(/Celebrate/) as HTMLButtonElement).disabled).toBe(true);
  });

  it('offers Sing only to whoever holds the mic and takes part, and Stop while a song is on', () => {
    asRole('participate');
    const { rerender } = render(<GatheringFace element={piece('karaoke-mic')} />);
    expect(pill(/Sing/)).toBeNull();
    act(() => setMicHolders(new Map([['karaoke-mic', 'other']])));
    expect(pill(/Sing/)).toBeNull();
    act(() => setMicHolders(new Map([['karaoke-mic', 'self']])));
    expect(pill(/Sing/)).toBeTruthy();
    const sent = asRole('participate');
    const song = { title: 'Row', lines: ['Row row row your boat'] };
    rerender(
      <GatheringFace
        element={piece('karaoke-mic', {
          piecePlay: { piece: 'karaoke', song, startedAt: 1, by: 'k' },
        })}
      />,
    );
    fireEvent.click(pill(/Stop/)!);
    expect(sent[0]!.delta).toEqual({ kind: 'piece-play', act: { do: 'karaoke-stop' } });
    cleanup();
    asRole('view');
    render(<GatheringFace element={piece('karaoke-mic')} />);
    expect(pill(/Sing/)).toBeNull();
  });

  it('shows the garden its stage, and Water to those who take part, held for ten minutes after', () => {
    const sent = asRole('edit');
    render(<GatheringFace element={piece('garden-bed')} />);
    expect(screen.getByText('Seeds')).toBeTruthy();
    fireEvent.click(pill(/Water/)!);
    expect(sent[0]!.delta).toMatchObject({ kind: 'piece-play', act: { do: 'garden-water' } });
    cleanup();
    asRole('participate');
    const watered = {
      piecePlay: {
        piece: 'garden',
        minutes: 300,
        lastVisit: Date.now(),
        lastWater: Date.now(),
        ids: [],
      },
    };
    render(<GatheringFace element={piece('garden-bed', watered)} />);
    expect(screen.getByText('Seedlings')).toBeTruthy();
    expect((pill(/Watered just now/) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    asRole('view');
    render(
      <GatheringFace
        element={piece('garden-bed', { piecePlay: { ...watered.piecePlay, lastVisit: 1 } })}
      />,
    );
    expect(screen.getByText('Seedlings, wilting')).toBeTruthy();
    expect(pill(/Water/)).toBeNull();
  });
});
