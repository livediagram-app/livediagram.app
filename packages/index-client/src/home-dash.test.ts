// Home's layout (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Pins and Home's layout"): the four
// movable widgets always somewhere, the widgets a person added each at most once and within their kind's limit.
import { describe, expect, it } from 'vitest';
import {
  addedCounts,
  addedWidgetOf,
  HOME_LAYOUT_DEFAULT,
  isHomeLayout,
  normaliseHomeLayout,
} from './home-dash';

describe('addedWidgetOf', () => {
  it('reads My Cards, a folder and a knowledgebase, and nothing else', () => {
    expect(addedWidgetOf('cards')).toEqual({ kind: 'cards', target: null });
    expect(addedWidgetOf('folder:f_1-a')).toEqual({ kind: 'folder', target: 'f_1-a' });
    expect(addedWidgetOf('knowledge:kb1')).toEqual({ kind: 'knowledge', target: 'kb1' });
    for (const no of ['recent', 'folder:', 'folder:a b', 'note:x', `folder:${'x'.repeat(60)}`])
      expect(addedWidgetOf(no), no).toBeNull();
  });
});

describe('normaliseHomeLayout', () => {
  it('keeps added widgets where they are, drops repeats and those past a limit, and adds a missing core one', () => {
    const out = normaliseHomeLayout({
      main: [
        'recent',
        'cards',
        'cards',
        'folder:a',
        'folder:b',
        'folder:c',
        'folder:d',
        'folder:e',
      ],
      side: ['knowledge:k', 'live', 'used', 'nope'],
    });
    expect(out).toEqual({
      main: ['recent', 'cards', 'folder:a', 'folder:b', 'folder:c', 'folder:d'],
      side: ['knowledge:k', 'live', 'used', 'inbox'],
    });
    expect(addedCounts(out)).toEqual({ cards: 1, folder: 4, knowledge: 1 });
    expect(normaliseHomeLayout(null)).toEqual(HOME_LAYOUT_DEFAULT);
  });
});

describe('isHomeLayout', () => {
  const core = ['inbox', 'live', 'used'];
  it('takes the core four with added widgets, and refuses repeats, limits and strangers', () => {
    expect(isHomeLayout(HOME_LAYOUT_DEFAULT)).toBe(true);
    expect(isHomeLayout({ main: ['recent', 'cards', 'knowledge:k'], side: core })).toBe(true);
    expect(isHomeLayout({ main: ['recent', 'cards'], side: ['inbox', 'live'] })).toBe(false);
    expect(isHomeLayout({ main: ['recent', 'folder:a', 'folder:a'], side: core })).toBe(false);
    expect(
      isHomeLayout({
        main: ['recent', 'knowledge:a', 'knowledge:b', 'knowledge:c', 'knowledge:d', 'knowledge:e'],
        side: core,
      }),
    ).toBe(false);
    expect(isHomeLayout({ main: ['recent', 'x:y'], side: core })).toBe(false);
  });
});
