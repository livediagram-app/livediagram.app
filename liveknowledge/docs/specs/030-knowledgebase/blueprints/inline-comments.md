# Blueprint: Comments on the Writing

Derived from [Comments on a page](../page-comments.md) "Comments on the writing" (Work Tracker 1484), with
[Article pages](../../007-editor/article-pages.md) "Comments and actions" and [Assigned actions](../../012-collaboration/assigned-actions.md).
A comment or an action on some words is the existing **margin note**: a `note` mark on the words and an
`article-note` element beside them whose `commentThread` and `action` are the platform's element thread and action.
This blueprint adds the read-mode door, detached notes, the Comments list, the due day and the MCP anchor; it adds no
storage, route or room op.

## Domain and naming

| Term                      | Identifier                                                                                                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| note                      | an `article-note` element (`ArticleNoteElement`) and the `note` mark naming it (`ArticleRun.note`)                                                 |
| anchor, the note's words  | the runs carrying its mark: `noteAnchorTexts(articles)` (`@liveknowledge/document` `article-note-anchors.ts`)                                      |
| holds a conversation      | `noteHoldsConversation(el)`: at least one comment, or an action                                                                                    |
| detached                  | a note element no writing of the tab marks: `detachedNoteIds(tab)`; derived, never stored                                                          |
| the note rows' entry      | `ReadingNoteEntry` (`apps/editor/components/page-notes/`), drawing nothing: the entry and the keys                                                 |
| a note made while reading | `ArticlesView.addReadingNote(flow, kind)` (`hooks/editor/useArticles.ts`)                                                                          |
| the menu's note rows      | `SelectionMenuActions.comment`, `.addAction`, fed by `setSelectionNoteEntry` (`@liveworkspace/workbench` `selection-menu/selection-note-entry.ts`) |
| the list's card           | `PageNoteCard`, from `pageNotesOf(tab)` (`apps/editor/lib/page-notes/page-notes.ts`)                                                               |
| the notes' look           | `noteMarkStyles(tab)`, drawn by `PageNotesLook`                                                                                                    |
| due day                   | `ElementAction.due` (`'YYYY-MM-DD'`), worded by `actionDueWords` (`@liveworkspace/index-client/action-due`)                                        |
| anchor on the wire        | `DocumentCommentThread.anchor`: `CommentThreadAnchor` = `{ text } \| { detached: true }`                                                           |

## Behaviour and state

- **Reading, words picked** (`readingPick`): inside one `.article-flow[data-readonly]` (the writing's view while
  read), not starting or ending in `h1` (the Title) or `table`. Otherwise no keys and no live rows.
- **Entry**: `canNote(writing)` is `can.takePart`, the range's `readWritingOf` is this writing and `noNoteWhy` is null;
  `whyNot(writing)` answers `noNoteWhy` (`NO_NOTE_IN_TITLE`, `NO_NOTE_IN_TABLE`) for the same session and writing.
- **Menu opened by the pick** (Work Tracker 1597): the workbench's `bindSelectionMenu` opens the one selection menu,
  quiet, on a non-touch `pointerup` wherever `canNoteHere`, so a Viewer's pick and a pick in the Title or a table open
  nothing by themselves. It goes on the words leaving, a `pointerdown` off it, Escape, a scroll that moves the words (not a side panel's), a row's press. No bar
  floats (the reading selection bar, `ReadingNoteBar`, is gone).
- **Keys** (they close the open menu): `noteKeyOf` reads `KeyM` (comment) and `KeyA` (action) with Alt and the platform's modifier (Meta on an
  Apple device, Ctrl elsewhere), no Shift, by `code`.
- **Menu rows**: `bindSelectionMenu` opens the menu where `canSendHere() || canNoteHere(view.dom)`; the rows'
  verbs pick the words again (`restore`) then call the entry. The sends are null where the session cannot send. The
  note rows sit in one group with the sends, before Send to Plan; `noteWhy` greys them with its reason.
- **addReadingNote**: refused for `!canEdit` and for `articleLocked(activeTab, flow)` (a locked page); the lens's own
  `locked: true` is not a refusal. `markNote` takes the browser's selection when the view's own is empty
  (`domPicked`), adds the mark, the host commits the flow's blocks and the marker in one `commitTabs` over the real
  tab (no edit lens while reading, so it writes the saved flow), then `openNote(id, kind)`.
- **Abandoned**: every note `addReadingNote` put is watched (`freshNotes`, by id with its tab) through `openNoteId`
  (the Assign dialog's note, else the open thread's). Once it has opened and is no longer the open one (closed, or a
  second note's thread opened over it) holding nothing (`noteHoldsConversation` false), `withAbandonedNoteDropped`
  takes its mark and its marker off its own tab in one `commitTabs`, even with another page open by then. Once per
  note.
- **Text deleted**: `useArticleIntake` and `write_article` (`article-write.ts`) call `withEmptyNoteMarkersRemoved`:
  only notes holding nothing lose their marker. Save keeps markers as before; Discard still drops the notes only the
  draft marked (`withDraftDiscarded`, unchanged).
- **Restore**: `restoredTab` ends with `withHeldNotesKept(next, stored)`.
- **Closed**: `isOpenAction(action)` false, or `commentThread.resolved`.

## Interfaces and contracts

- `@liveknowledge/document`: `noteHoldsConversation`, `withEmptyNoteMarkersRemoved`, `detachedNoteIds`,
  `noteAnchorTexts` (`NOTE_ANCHOR_MAX` 280), `articlesWithoutNoteMarks` (runs joined again with `normaliseRuns`),
  `withHeldNotesKept`. Pure; the same object back when nothing changes.
- api: `savedPageChanged` compares the saved writing without note marks and the elements without `article-note`
  markers, only after the plain comparison says they differ. `threadsOfTab` adds `anchor` to an `article-note`
  thread: `{ text }` from `savedArticlesOf(tab)`, `{ detached: true }` when no writing marks it, none when only the
  draft does. The index push (`document-outbox.ts`) titles a note's thread and action rows by their words through
  `withNoteQuotes` (`document-room/note-row-labels.ts`), parsing the saved writing only when a row is a note's.
- editor: the page scroller's press-off-the-writing release (`read-selection.ts`) skips a press from outside the
  scroller, which reaches it only through a React portal, so the menu's rows keep the words they act on.
- agent-verbs: `ListedCanvasThread.anchor`, described in `list_threads`' output schema.
- workbench: `setSelectionNoteEntry({ canNote, whyNot, note })` answers its unregister; `selectionNoteVerb`,
  `canNoteHere`, `selectionNoteWhyNot`; `SelectionMenuActions.noteWhy`, `SelectionMenuAsk.quiet`,
  `MenuActionRow`'s `why`.
  `SelectionMenuActions.sendToPlan` is now nullable.
- editor: `SaveActionInput.due` (`string | null`; null clears it).

## Data and persistence

No schema step and no new field but `ElementAction.due` (optional, in the tab body as every action field, synced,
kept in snapshots and versions, ignored by every reader that does not know it). A note's mark and marker are
written into the saved page as any element and run are; copies and exports keep them as before.

## Errors and edge cases

- No words picked, or only spaces: nothing. Words across the writing's edge: nothing.
- A handle with no layout for the words (`markNote` finds no box): nothing written, false.
- A page locked after the menu opened: `addReadingNote` refuses.
- A note's words left only in a draft: anchored for the editors in edit mode; for readers its marker is hidden (the
  read lens holds no mark) and the api lists it with no anchor rather than read the draft.
- An id that is not a plain token: escaped in the style sheet (`cssString`).
- A due day that is not a calendar day: shown as none.

## Security and trust

The room and the api gate the note's element thread and action as every element's (share roles unchanged). The
editor gates every door on `can.takePart`. The anchor never reads a draft. Mentions are the composer's existing
team-member rule; nothing new is sent to anyone.

## Performance and limits

- Listeners while a session may note: one `keydown` (`ReadingNoteEntry`). The selection menu's own `pointerup`
  (capture) and passive `scroll` run per writing view; a `pointerup` costs one frame and `canNoteHere` (one range, a
  closest() each end) before any layout read. None run per keystroke in the writing's own handlers.
- `pageNotesOf` and `noteMarkStyles` run in a memo on the active tab's `elements` and `articles`; both return at once
  on a page with no note, and otherwise make one pass over the runs (`noteAnchorTexts`).
- The style sheet holds one selector per closed or detached note; empty pages write no `<style>`.

## Presentation and UX

The rows: the selection menu's plain rows (PortalMenu), Comment (speech bubble) and Add Action (tick in a ring) with
their keys at the right edge, greyed with a 12 px reason line where no note goes. The cards: the thread card's surface, a 28 px
glyph chip in the note's colour, the quote with a 2 px left rule in its colour, two lines at most; Detached in an
amber chip; due day red once past while open. Light and dark tokens throughout.

## Accessibility

The rows are `menuitem`s of the "Selection" menu, a greyed one `aria-disabled` with its reason in its name; a menu
opened by the pick moves no focus, so ⌘C and the keys still reach the words. A card is one `button`
named "Comment on “words”" or "Comment, its words were deleted". Colour is never the only signal (glyph, Detached
chip, the words "Due").

## Observability

`debugLog('[article] margin note added', { reading })`; telemetry as the spec lists.

## Testing

| Rule                                                      | Test                                                                       |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| anchor survives edits, undo; detached kept, empty gone    | `apps/editor/lib/article/article-note-anchoring.test.ts`                   |
| the package helpers                                       | `packages/document/src/article-note-anchors.test.ts`                       |
| addReadingNote writes the saved page, refusals, abandoned | `apps/editor/hooks/editor/useArticles.reading-note.test.ts`                |
| menu on the pick, keys, menu rows and the list, by role   | `apps/editor/components/page-notes/page-notes-roles.test.tsx`              |
| list derivation, styles, the pick, the reasons, keys      | `apps/editor/lib/page-notes/*.test.ts`                                     |
| not an update, restore keeps notes, the anchor on wire    | `apps/api/src/knowledge/note-anchors-api.test.ts`                          |
| agent write keeps detached notes                          | `packages/edit-operations/src/pages/article-write.test.ts`                 |
| menu rows and entry, due words                            | workbench `selection-menu/*.test.ts(x)`, index-client `action-due.test.ts` |
| MCP anchor                                                | `packages/agent-verbs/src/mcp/thread-run.test.ts`                          |

## Constants and configuration

`NOTE_ANCHOR_MAX` 280 (the email quote's length, comment-mentions.md); the menu's `PICK_GAP_PX` 6 (workbench).

## Not built

Starting a note on words from an agent; re-attaching a detached note to new words; the due day in the Inbox and the
assign email.
