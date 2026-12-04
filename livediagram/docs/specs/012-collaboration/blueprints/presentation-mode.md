# Presentation mode blueprint

Derived from [Presentation mode](../presentation-mode.md): "Motion" (slide moves and the entrance as View
Transitions) and "Full screen" (refusals logged). The rest of presentation mode predates blueprints.

## Domain and naming

| Term             | Identifier                                                                                              | Meaning                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Slide surface    | `CANVAS_ROOT_SELECTOR` (`[data-canvas-a11y-root]`, `../packages/workbench/src/lib/canvas-selectors.ts`) | The canvas `<main>`, the one element a slide transition captures   |
| Surface boundary | `<ViewTransition>` around `<main>` in `Canvas.tsx`                                                      | `default="none"`, `update` keyed by `SLIDE_VIEW_TRANSITION_UPDATE` |
| Slide type       | `SlideTransitionType`                                                                                   | `slide-in`, `slide-forward`, `slide-back`, `slide-fade`            |
| Move type        | `slideTransitionType(transition, from, to)`                                                             | The type a move runs as, or `null` for None or no move             |
| Asked-for slide  | `asked` (ref in `PresentationHost`)                                                                     | The slide last asked for, while React holds the transition         |
| Pending          | `data-slide-move="pending"` on `<html>`                                                                 | The first slide held hidden until the screen settles               |
| Settle           | `whenScreenSettles(ready)`                                                                              | Waits for fullscreen (or its refusal, or 600 ms) and two frames    |

## Behaviour and state

### A move

1. `PresentationOverlay` calls `onGo(next, step?)` (keys, clicks, the HUD's buttons, auto-advance, the jump list); a
   step (Next, Back, a click, auto-advance) names its direction, `1` or `-1`, and a jump (Home, End, the list) none.
2. `PresentationHost` resolves the target: for a step it is `max(0, (asked ?? at) + step)`, wrapping to `0` at the end
   with Loop on, and past the end state it leaves the deck (`exitPresentation`, answering `null`) unless a move there
   is still on its way, when it stops at the end state; a jump keeps `clamp(next, 0 … runnable.length)`. It writes
   `asked` and answers the target.
3. `type = slideTransitionType(config.transition, asked ?? at, target)`. With no type it calls
   `setPresentingAt(target)` and stops.
4. Otherwise `startTypedTransition(type, () => setPresentingAt(target))` (`../packages/workbench/src/lib/view-transition.ts`), which
   runs it plainly under `prefersReducedMotion()` and in a typed `startTransition` otherwise.
5. The layout effect on `[at, shown]` clears `asked` once `at` equals it, records the direction for the HUD and sets
   `data-presenting`, `data-hide-pointer` and `--lvd-slide-ms`; it drives no animation itself.

### The entrance

1. Presenting starts with `data-slide-move="pending"` (the surface held at `opacity: 0`).
2. `whenScreenSettles` waits for fullscreen (or its refusal, or 600 ms) and two frames. When it is ready, the host removes `pending` inside
   `startTypedTransition('slide-in', () => setRevealed(true))`, where `revealed` is state that drives
   `data-slide-move` (`pending` until revealed). Under reduced motion it removes `pending` plainly.
3. The surface boundary's `update` for `slide-in` runs `lvd-slide-in` on the new picture; the old (empty) picture
   is not drawn.

### Full screen

`PresentationOverlay`'s effect keeps `document.documentElement.requestFullscreen()` (the whole document, which no
component renders, so the document listeners in `whenScreenSettles` stay). Its `.catch` logs instead of swallowing:
`console.warn('[presentation] fullscreen-refused', reason)` on entry and `[presentation] fullscreen-exit-failed` on
exit.

## Interfaces and contracts

```ts
// packages/workbench/src/components/canvas/slide-transition.ts
export const SLIDE_TRANSITION_TYPES: readonly [
  'slide-in',
  'slide-forward',
  'slide-back',
  'slide-fade',
];
export type SlideTransitionType = (typeof SLIDE_TRANSITION_TYPES)[number];
export const SLIDE_VIEW_TRANSITION_UPDATE: Record<SlideTransitionType | 'default', string>; // default: 'none'
export function slideTransitionType(
  transition: SlideTransition,
  from: number,
  to: number,
): Exclude<SlideTransitionType, 'slide-in'> | null;
export function whenScreenSettles(ready: () => void): () => void;
```

Decks a template seeds (spec "Decks a template seeds"):

```ts
// packages/templates/src/template-slides-data.ts: hand-written, in talk order
export type TemplateSlideSpec = {
  name: string;
  notes: string;
  anchors?: readonly string[]; // absent = the overview, every drawn element
  rows?: boolean; // widen to the board's width
  under?: boolean; // take in what sits straight under the region
};
export const TEMPLATE_SLIDES: Partial<Record<TemplateKind, readonly TemplateSlideSpec[]>>;
// packages/templates/src/template-slides.ts
export function isPresentedTemplate(kind: TemplateKind): boolean;
export function templateSlides(kind: TemplateKind, tab: Tab, newId: () => string): Slide[];
export function withAppendedSlides(
  presentation: string | null,
  added: readonly Slide[],
): string | null;
// apps/editor: useSlideDeck(...).appendSlides(slides); lib/new-document-content.ts newDocumentPresentation(kind, tab)
// apps/mcp/src/template-deck.ts
export function appendTemplateDeck(env, token, documentId, kind, tab): Promise<string | null>; // the note
```

Slides an agent appends (spec "Slides an agent appends"):

```ts
// packages/document/src/slide-deck.ts
export function parseSlides(raw: unknown): Slide[] | null; // null unless an array of slides, every one well formed
export function mergeSlides(deck: Deck, added: readonly Slide[]): Deck; // ids it lacks, after its own; same deck if none
export function appendToStoredPresentation(
  presentation: string | null,
  added: readonly Slide[],
): { presentation: string | null; added: Slide[] }; // the first deck merged, later decks kept
// packages/api-schema/src/room-op.ts: RoomOp gains { kind: 'deck-slides'; slides: Slide[] }, a SYSTEM_OP_KINDS kind
// apps/api/src/routes/documents.ts: PUT body `appendSlides`; apps/api/src/room-client.ts relayDeckSlides(env, id, slides)
// apps/api/src/room-internal.ts: WORKER_MUTATION_KINDS gains 'deck-slides'
// apps/editor: room-op-receive.ts hands it to receiveDeckSlides (useEditorRoom's receiveDeckSlidesRef, filled by
// useEditorPresentation) -> useSlideDeck(...).receiveSlides(slides)
export const DECK_ECHO_WINDOW_MS = 10_000; // useSlideDeck: a deck save this recent is saved again with them
```

1. The MCP sends `PUT { appendSlides }`. The api's `appendDocumentSlides` (document-content.ts) reads the stored
   deck, `appendToStoredPresentation`, refuses past `MAX_DECK_LEN`, and writes with
   `UPDATE ... WHERE id = ? AND presentation IS <the text it read>`; no row changed means a save landed in between, so
   it reads again, up to `DECK_APPEND_ATTEMPTS` (5), then logs `[deck-append] lost every race for the deck` and the
   route answers 409 `deck_busy`. It runs before the rename, so a refused append writes nothing. When any slide was
   added, `relayDeckSlides` with those alone (best-effort and logged, like the rename relay).
2. The answer's `presentation` holding every slide id is the MCP's proof; without it (an api from before) it falls back
   to `withAppendedSlides` and a whole-deck `PUT`.
3. The editor checks the op's envelope (`room-op-shape.ts`: `slides` is an array), then `receiveSlides` keeps only
   well-formed slides (`parseSlides` per slide) and `mergeSlides` them. Nothing new: nothing changes. Otherwise, when
   not read-only and a save is pending or the last one went out within `DECK_ECHO_WINDOW_MS`, the merged deck is saved.
4. A full resync (`useRoomResync`) reads the document's `presentation` with its tab list and hands it to
   `useSlideDeck(...).receiveStoredDeck` (through `useEditorRoom`'s `receiveStoredDeckRef`): `mergeSlides` of the
   stored first deck, never saved, skipped while a save is pending or within `DECK_ECHO_WINDOW_MS`.

A slide's region is the union of its anchors (first line of a label or page title, whole match first, then as a
prefix) and each anchor's panel: the smallest element round it under `PANEL_MAX_SHARE` of the board. Its members are
the elements whose centre lies in the region and that are no bigger than it; arrows are left to `resolveSlide`.

## Errors and edge cases

| Case                                                        | Handling                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------ |
| A press while a move animates                               | Counted from `asked`; React commits the latest target after the move     |
| A jump (the list, Home, End) while a move animates          | Taken as given; `asked` becomes it                                       |
| A step past the last slide                                  | Clamped to `runnable.length` (the end state)                             |
| The deck edited under the presenter                         | `at` follows the slide by id; `asked` clears when they meet              |
| No View Transitions in the browser                          | React applies the change; the slide cuts                                 |
| The tab hidden mid-move                                     | The browser skips the animation; the state is already committed          |
| Fullscreen refused or failing to exit                       | Logged; the deck runs in the window                                      |
| Leaving mid-move                                            | Unchanged: the exit restores the view in the same commit                 |
| A template slide's anchor is gone from the tab              | That slide is left out; the others seed                                  |
| A template lands on a tab with work on it                   | Nothing lands, so no slides are appended                                 |
| `add_tab` cannot read or write the deck                     | The tab stays made; the result's note says the slides were not added     |
| An appended slide the deck already holds                    | Skipped by id, on the api and in every editor; nothing added twice       |
| `appendSlides` with `presentation`, or not slides           | 400 `invalid appendSlides`, nothing written                              |
| The room cannot be reached after an append                  | The deck is stored; logged; open editors get the slides on reload        |
| A whole-deck save lands between the append's read and write | The compare-and-set misses; the append reads again and merges into it    |
| Every attempt loses that race                               | 409 `deck_busy`, nothing written; the MCP's note says not added          |
| The room cannot replay a `deck-slides` op                   | The resync reads the stored deck back and merges it                      |
| A viewer (read only) picks nothing                          | `appendSlides` is a no-op when read only                                 |
| A copy of the item (Make a Copy, Duplicate)                 | Carries the deck, slides re-pointed at the copy's tab ids (`copiedDeck`) |
| A copy's slide on a tab it does not take, or a scoped copy  | Left out; a tab-scoped copy carries no deck                              |
| A copy of an unreadable deck                                | Dropped; the copy starts with none                                       |

## Performance and limits

Measured by `apps/editor/e2e/perf/slide-transition.perf.ts` at a 4x CPU slowdown on 100-element slides: a key paints
in under 16 ms and the longest task stays under the earlier DOM copy's (about 112 ms). The probe is the regression
check; a build that loses either is a defect.

## Presentation and UX

The travel, curve and durations are the `lvd-slide-*` keyframes on `--lvd-slide-ms`. The page root takes no part, so the HUD
does not cross-fade.

## Accessibility

Reduced motion (either source) cuts. The slide announcer, focus and the HUD's controls are untouched.

## Observability

| Fingerprint                             | When                        |
| --------------------------------------- | --------------------------- |
| `[presentation] fullscreen-refused`     | `requestFullscreen` rejects |
| `[presentation] fullscreen-exit-failed` | `exitFullscreen` rejects    |

## Testing

| Rule                                    | Test                                                                                                                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Types per transition and direction      | `slide-transition.test.ts`: `slideTransitionType`                                                                                                                                    |
| A move runs in a typed transition       | `PresentationHost.test.tsx`: `addTransitionType` called with the move's type                                                                                                         |
| Reduced motion and None start none      | `PresentationHost.test.tsx`                                                                                                                                                          |
| Quick steps all land                    | `PresentationHost.test.tsx`: three steps before a commit land three slides on                                                                                                        |
| Quick steps at the ends                 | `PresentationHost.test.tsx`: the overlay names a step's direction (`onGo(next, ±1)`); the host wraps (Loop), stops or leaves from `asked`, and takes Home, End and the list as given |
| The entrance waits, then reveals typed  | `PresentationHost.test.tsx` with `whenScreenSettles` driven                                                                                                                          |
| Refusals are logged                     | `PresentationOverlay.test.tsx`                                                                                                                                                       |
| It moves, lands and stays fast          | `e2e/presentation-mode.spec.ts`; `e2e/perf/slide-transition.perf.ts` (Chromium, Firefox)                                                                                             |
| Every presented template finds its deck | `packages/templates/src/template-slides.test.ts`                                                                                                                                     |
| Create seeds, add_tab appends           | `apps/mcp/src/template-deck.test.ts`; `create-in-place.test.ts`                                                                                                                      |
| A pick in the editor appends            | `useTemplateFlow.deck.test.ts`; `useSlideDeck.append.test.ts`                                                                                                                        |

## Constants and configuration

| Constant             | Value                                   | Provenance      | Safe range |
| -------------------- | --------------------------------------- | --------------- | ---------- |
| `SETTLE_FAILSAFE_MS` | 600                                     | Spec "Entering" | 300–1000   |
| `--lvd-slide-ms`     | 220 / 380 / 620 (Quick / Normal / Slow) | `SLIDE_SPEEDS`  | Spec       |
| `PANEL_MAX_SHARE`    | 0.4 of the board's area                 | Template decks  | 0.25–0.6   |
| `UNDER_GAP`          | 48 px                                   | Template decks  | 24–80      |

## Defaults ledger

PM1 and PM2 in [DEFAULTS.md](DEFAULTS.md).
