// Every tab-level migration a stored tab needs on the way in, in one call
// (docs/specs/011-theme/retired-schemes.md): the api worker's tab read and thumbnail render, the
// offline store's tab load and a file import all run this, so a new migration
// is added once and reaches every entry point.
import { upgradeLegacyLinks } from '@liveworkspace/element-model/legacy-links';
import { migrateWhiteboardKind } from './legacy-whiteboard-tab';
import { migrateRetiredScheme } from './retired-schemes';
import { migrateRetiredPattern } from './floors';
import { migrateRetiredTheme } from './retired-themes';
import { dropCustomTheme } from '@liveworkspace/element-model/retired-custom-themes';
import { dropRetiredPages } from './retired-pages';
import { dropRetiredPlan } from './retired-plan';
import { dropRetiredLayers } from './retired-layers';
import { dropRetiredVote } from './retired-vote';
import { dropRetiredTimer } from './retired-timer';
import { dropRetiredLocks } from './retired-locks';
import { dropRetiredDoorSwing } from './retired-door-swing';
import { dropRetiredNoteElements, dropRetiredNotes } from './retired-notes';
import { migrateStoredElements } from './stored-elements';
import { settleTabFields } from '@liveworkspace/model-core/tab-fields';
import type { Element, Tab } from './index';
import { isRecord } from '@liveworkspace/model-core/is-record';

export function migrateStoredTab<
  T extends Pick<Tab, 'theme' | 'backgroundColor' | 'patternColor' | 'elements'>,
>(tab: T): T {
  // A former Pages tab (./retired-pages) opens as an ordinary meeting board, its pages, articles and page-only elements
  // dropped, and a former Plan tab (./retired-plan) the same way, its dashboard, form and Plan-only elements dropped.
  // A tab saved with layers (./retired-layers) loses them, so every element is visible and free to pick, and one
  // saved with a dot vote (./retired-vote), a Session strip timer (./retired-timer) or a lock on the tab
  // (./retired-locks) loses that; an element's own lock stays (docs/specs/008-canvas/element-locking.md).
  // A door saved shut (./retired-door-swing) loses that too: doors open on their own.
  // A text or a sticky note (./retired-notes) is dropped: a Space holds neither.
  const kept = dropRetiredNotes(
    dropRetiredDoorSwing(
      dropRetiredLocks(
        dropRetiredTimer(
          dropRetiredVote(dropRetiredLayers(dropRetiredPlan(dropRetiredPages(tab)))),
        ),
      ),
    ),
  );
  // A former whiteboard (./legacy-whiteboard-tab) first: it inks the elements the rest then see.
  // Its own fields that renderers read raw (the background colours) are settled before anything reads them.
  // A tab on a custom theme, which are gone (./retired-custom-themes), opens on Default.
  // A diagram pattern (dots, graph paper, ruled lines...) opens as the floor nearest it (./floors.ts).
  const schemed = migrateRetiredPattern(
    dropCustomTheme(
      migrateRetiredTheme(migrateRetiredScheme(migrateWhiteboardKind(settleTabFields(kept)))),
    ),
  );
  if (!Array.isArray(schemed.elements)) return schemed;
  // Element links from before the document rename (./legacy-links) are upgraded here too.
  const elements = upgradeLegacyLinks(migrateStoredElements(schemed.elements));
  return elements === schemed.elements ? schemed : { ...schemed, elements };
}

/**
 * The same migrations for a tab that arrives from outside (an api write, a realtime peer, a file):
 * untrusted, so anything that is not an object whose elements are all objects passes through
 * unchanged for validation to refuse. Run before `isValidTab`, so a former stored shape is
 * converted, not refused.
 */
export function migrateIncomingTab(tab: unknown): unknown {
  if (!isRecord(tab) || !Array.isArray(tab.elements) || !tab.elements.every(isRecord)) return tab;
  const elements = tab.elements.length;
  return readableOr(tab, elements, () =>
    migrateStoredTab(tab as Pick<Tab, 'theme' | 'backgroundColor' | 'patternColor' | 'elements'>),
  );
}

/** Untrusted elements (a paste, a file) through the stored-element migrations; non-objects, texts and sticky notes
 *  (./retired-notes) dropped. */
export function migrateIncomingElements(elements: readonly unknown[]): Element[] {
  const records = elements.filter(isRecord) as unknown as Element[];
  return readableOr(records, records.length, () =>
    migrateStoredElements(dropRetiredNoteElements(records)),
  );
}

// The migrations run before validation and read an element's fields as their types (a chip's label as text): a
// malformed element can make one throw. Untrusted input that does is handed back as it came, for validation to refuse
// as it refuses any malformed input, never thrown out of an api route, a peer's op or an import.
function readableOr<T>(received: T, elements: number, migrate: () => T): T {
  try {
    return migrate();
  } catch {
    console.warn('[migrate] incoming-unreadable', { elements });
    return received;
  }
}
