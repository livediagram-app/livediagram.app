// A copy's slide deck (each product's docs/specs/012-collaboration/presentation-mode.md "Persistence"): the source's
// stored deck with every slide re-pointed at the copy's fresh tab ids, so Make a Copy keeps the slides and their
// speaker notes as Import a copy of the item's file already did. Read without any product's slide type: a deck is
// `{ decks: [{ slides: [{ tabId, ... }] }] }`, and everything but a slide's tab is carried as stored.
//
// A slide whose tab the copy does not take is left out (it would name a tab of the source). A deck that does not read
// as one is dropped rather than carried broken, and a deck left with no slides is none.

type StoredDeck = { decks: { slides: Record<string, unknown>[] }[] };

function readDeck(text: string): StoredDeck | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { decks?: unknown }).decks))
    return null;
  return raw as StoredDeck;
}

export function copiedDeck(
  presentation: string | null | undefined,
  tabIdMap: ReadonlyMap<string, string>,
): string | null {
  if (!presentation) return null;
  const stored = readDeck(presentation);
  if (!stored) return null;
  let slides = 0;
  const decks = stored.decks.map((deck) => {
    const kept: Record<string, unknown>[] = [];
    for (const slide of Array.isArray(deck?.slides) ? deck.slides : []) {
      const tabId = slide && typeof slide === 'object' ? slide.tabId : undefined;
      const next = typeof tabId === 'string' ? tabIdMap.get(tabId) : undefined;
      if (next) kept.push({ ...slide, tabId: next });
    }
    slides += kept.length;
    return { ...deck, slides: kept };
  });
  return slides > 0 ? JSON.stringify({ ...stored, decks }) : null;
}
