import { describe, expect, it } from 'vitest';
import { copiedDeck } from './copied-deck';

const map = new Map([
  ['a', 'a2'],
  ['b', 'b2'],
]);

type Deck = { decks: [{ slides: unknown[] }] };

describe('copiedDeck', () => {
  it('re-points every slide at the copy and keeps its notes, name and hidden flag', () => {
    const deck = JSON.stringify({
      decks: [
        {
          slides: [
            { id: 's1', tabId: 'a', elementIds: ['x'], notes: 'Say hello', name: 'Intro' },
            {
              id: 's2',
              tabId: 'b',
              pageId: 'p',
              hidden: true,
              noteCards: [{ id: 'c', text: 'Hi' }],
            },
          ],
        },
      ],
    });
    const copied = JSON.parse(copiedDeck(deck, map)!) as Deck;
    expect(copied.decks[0].slides).toEqual([
      { id: 's1', tabId: 'a2', elementIds: ['x'], notes: 'Say hello', name: 'Intro' },
      { id: 's2', tabId: 'b2', pageId: 'p', hidden: true, noteCards: [{ id: 'c', text: 'Hi' }] },
    ]);
  });

  it('leaves out a slide on a tab the copy does not take', () => {
    const deck = JSON.stringify({
      decks: [
        {
          slides: [
            { id: 's1', tabId: 'a' },
            { id: 's2', tabId: 'gone' },
          ],
        },
      ],
    });
    expect((JSON.parse(copiedDeck(deck, map)!) as Deck).decks[0].slides).toEqual([
      { id: 's1', tabId: 'a2' },
    ]);
  });

  it('is none for no deck, an unreadable one, or one left with no slides', () => {
    expect(copiedDeck(null, map)).toBeNull();
    expect(copiedDeck(undefined, map)).toBeNull();
    expect(copiedDeck('', map)).toBeNull();
    expect(copiedDeck('not json', map)).toBeNull();
    expect(copiedDeck('{"nope":1}', map)).toBeNull();
    expect(copiedDeck('{"decks":[{"slides":[{"id":"s","tabId":"gone"}]}]}', map)).toBeNull();
    expect(copiedDeck('{"decks":[{"slides":[null, 3]}, null]}', map)).toBeNull();
  });
});
