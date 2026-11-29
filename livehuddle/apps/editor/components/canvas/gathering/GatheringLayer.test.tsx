// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element, type ElementDelta } from '@livehuddle/document';

// docs/specs/009-elements/gathering-pieces.md: a crowd sets the Balloons off once, a burst seen arriving shows the
// banner, the garden counts this screen's minutes ten at a time, the lyrics show on the nearest Screen while the mic
// is held, and walking off the mic ends your song. A Viewer sends nothing.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const moments = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock('@/lib/piece-moments', async (real) => ({
  ...(await real<object>()),
  playMoment: (id: string) => moments.played.push(id),
}));

import { setTimerPieceControls } from '@/lib/timer-piece-controls';
import { micHolder } from '@/lib/gathering/mic-holders';
import { GatheringLayer } from './GatheringLayer';

let sent: { id: string; delta: ElementDelta }[] = [];
const take = (takePart: boolean) =>
  setTimerPieceControls({ takePart, send: (id, delta) => sent.push({ id, delta }) });
const at = (
  kind: Parameters<typeof createShape>[0],
  x: number,
  y: number,
  extra = {},
): Element => ({ ...createShape(kind, x, y), id: kind, ...extra });
const balloons = at('balloons', 0, 0);
const foot = { x: 28, y: 99 };
const walker = (dx: number, seatedOn: string | null = null) => ({
  avatar: { x: foot.x + dx, y: foot.y, seatedOn },
});

function layer(props: Partial<Parameters<typeof GatheringLayer>[0]> = {}) {
  return (
    <GatheringLayer
      active
      elements={[balloons]}
      selfX={null}
      selfY={null}
      selfOn={null}
      peers={[]}
      takePart
      {...props}
    />
  );
}

beforeEach(() => {
  sent = [];
  moments.played = [];
  take(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setTimerPieceControls(null);
});

describe('the gathering layer', () => {
  it('sends one burst when three gather, and none from a Viewer', () => {
    const { rerender } = render(layer({ peers: [walker(0), walker(10)] }));
    expect(sent).toHaveLength(0);
    rerender(layer({ peers: [walker(0), walker(10)], selfX: foot.x, selfY: foot.y }));
    expect(sent.map((s) => s.delta)).toMatchObject([
      { kind: 'piece-play', act: { do: 'celebrate' } },
    ]);
    rerender(layer({ peers: [walker(0), walker(10), walker(20)], selfX: foot.x, selfY: foot.y }));
    expect(sent).toHaveLength(1);
    cleanup();
    sent = [];
    take(false);
    render(layer({ peers: [walker(0), walker(10), walker(20)], takePart: false }));
    expect(sent).toHaveLength(0);
  });

  it('shows the banner and plays the confetti for a burst seen arriving, never for one already there', () => {
    const burst = (seq: number) =>
      at('balloons', 0, 0, {
        piecePlay: { piece: 'balloons', seq, at: 1, message: 'Happy Birthday Sam!', ids: [] },
      });
    const { rerender } = render(layer({ elements: [burst(3)] }));
    expect(screen.queryByText('Happy Birthday Sam!')).toBeNull();
    rerender(layer({ elements: [burst(4)] }));
    expect(screen.getByText('Happy Birthday Sam!')).toBeTruthy();
    expect(moments.played).toEqual(['balloons']);
  });

  it('counts the garden ten minutes at a time while the tab is visible', () => {
    vi.useFakeTimers();
    const garden = at('garden-bed', 400, 400);
    render(layer({ elements: [garden] }));
    act(() => {
      vi.advanceTimersByTime(9 * 60_000);
    });
    expect(sent).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(sent.map((s) => s.delta)).toMatchObject([
      { kind: 'piece-play', act: { do: 'garden-visit', minutes: 10 } },
    ]);
  });

  it('shows the lyrics on the nearest Screen while the mic is held, and ends your song as you walk off', () => {
    const song = { title: 'Row Row Row Your Boat', lines: ['Row, row, row your boat'] };
    const mic = at('karaoke-mic', 100, 100, {
      piecePlay: { piece: 'karaoke', song, startedAt: Date.now(), by: 'me' },
    });
    const screenEl = at('screen', 300, 60);
    const { rerender, container } = render(layer({ elements: [mic, screenEl] }));
    // Nobody at the mic: nothing shows.
    expect(container.ownerDocument.querySelector('[data-lyrics-card]')).toBeNull();
    rerender(layer({ elements: [mic, screenEl], selfOn: 'karaoke-mic' }));
    expect(micHolder('karaoke-mic')).toBe('self');
    expect(screen.getByText('Row, row, row your boat')).toBeTruthy();
    rerender(layer({ elements: [mic, screenEl], selfOn: null }));
    expect(sent.map((s) => s.delta)).toEqual([{ kind: 'piece-play', act: { do: 'karaoke-stop' } }]);
  });
});
