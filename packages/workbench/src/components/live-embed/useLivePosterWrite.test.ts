// @vitest-environment jsdom

// A live embed's redrawn snapshot is written outside undo history (live-embeds.md "Kept fresh"): only on the embed it
// names, only when the picture differs, and the same tabs handed back otherwise so nothing saves.
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLivePosterWrite, withLivePosterIn } from './useLivePosterWrite';

const OLD = 'data:image/webp;base64,AA==';
const NEW = 'data:image/webp;base64,BB==';
const embed = (id: string, livePoster?: string) => ({
  id,
  type: 'video',
  embedProvider: 'live',
  ...(livePoster ? { livePoster } : {}),
});
const tabs = () => [
  { id: 't1', elements: [{ id: 'box', type: 'shape' }] },
  { id: 't2', elements: [embed('e1', OLD), embed('e2', OLD)] },
];

describe('withLivePosterIn', () => {
  it('sets the one embed’s picture, wherever its tab is, leaving the rest as they were', () => {
    const before = tabs();
    const after = withLivePosterIn(before, 'e1', NEW);
    expect(after[0]).toBe(before[0]);
    expect(after[1]!.elements[0]).toEqual(embed('e1', NEW));
    expect(after[1]!.elements[1]).toBe(before[1]!.elements[1]);
  });

  it('hands the same tabs back for the same picture, another kind of element, a missing one or a bad picture', () => {
    const before = tabs();
    expect(withLivePosterIn(before, 'e1', OLD)).toBe(before);
    expect(withLivePosterIn(before, 'box', NEW)).toBe(before);
    expect(withLivePosterIn(before, 'nope', NEW)).toBe(before);
    expect(withLivePosterIn(before, 'e1', 'data:image/svg+xml;base64,AA==')).toBe(before);
  });
});

describe('useLivePosterWrite', () => {
  it('ticks the write for an Editor and does nothing for anyone else', () => {
    type Tabs = ReturnType<typeof tabs>;
    const tick = vi.fn<(map: (ts: Tabs) => Tabs) => void>();
    const { result, rerender } = renderHook(
      ({ can }) => useLivePosterWrite<Tabs[number]>(can, tick),
      {
        initialProps: { can: true },
      },
    );
    result.current('e1', NEW);
    expect(tick).toHaveBeenCalledTimes(1);
    const before = tabs();
    const written = tick.mock.calls[0]![0](before);
    expect(written[1]!.elements[0]).toEqual(embed('e1', NEW));
    rerender({ can: false });
    result.current('e1', NEW);
    expect(tick).toHaveBeenCalledTimes(1);
  });
});
