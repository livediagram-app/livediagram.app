# Element locking

The owner (2026-11-28): "I should be able to lock elements like grass etc so I don't accidentally move them". A
Space is built on big ground pieces (a lawn, a quad, a garden path) that everything else stands on. A press between
two desks lands on the lawn, and the lawn moves. Locking takes a piece out of reach of the pointer, so the press
lands on the canvas instead, and drawing a room or a marquee over locked grass just works.

This brings element locking back after its removal (2026-11-07, Work Tracker #625,
[Not in livehuddle](../002-project-scope/not-in-livehuddle.md#element-and-tab-locking)), in a different shape from
livediagram's lock. Tab locking stays gone.

## What a lock is

- An element carries `locked?: boolean`. `true` is locked; unlocking removes the field (never writes `false`).
- A lock is an ordinary edit: it is one undo step, it syncs to everyone in the room as any element change does, and
  it saves with the tab. Undo and Redo take it back and forth.
- Any boxed element may be locked. A locked element looks exactly as it did; nothing about its drawing changes.

## What a lock does on the canvas

A locked element is **out of reach of the pointer for editing**. For every editing gesture it behaves as if it were
the canvas:

- **A press passes through it.** A left press on it does not select, move, resize or turn it. The press goes to the
  canvas: with the Select tool it starts a marquee, with Space or the pan tool a pan, with a drawing tile armed it
  draws (a room drawn over locked grass), and a press that never moves deselects as a press on the empty canvas
  does. A finger pans across it as across the empty board, and a tap on it does nothing.
- **A double-click passes through it** to the canvas too, and opens no editor.
- **A marquee never picks it up**, Select All (`Cmd/Ctrl+A`) leaves it out, and Tab / Shift+Tab traversal
  ([Canvas accessibility](../004-interface-design/canvas-accessibility.md)) skips it.
- **Nothing selects it**, so nothing deletes, cuts, duplicates, nudges, resizes or turns it, and no Delete key reaches
  it. Locking a selection deselects it.
- **What is on top of it is untouched**: a desk on locked grass selects and drags as before.
- **Walking is untouched.** Avatar mode reads pieces from their footprint, not through selection, so a locked
  piece is walked on, sat on and used exactly as an unlocked one. A piece's own controls (a Jukebox's Play) still
  work: they are the piece's, not an edit.
- A Door attached to a room still rides that room's move; locking the Door on its own does not hold it.

## Finding and unlocking it

- **A small padlock mark** shows at its top-left corner while the pointer is over it, so the reason a press passed
  through is never a mystery. It is drawn, never pressed (pointer-inert), and hidden otherwise.
- **Right-click** (or a long-press with a finger) on a locked element still opens a menu: the **Locked element
  menu**, a short menu with one row, **Unlock**. It never selects the element.
- **The canvas menu** (a right-click on the empty canvas, which opens the tab menu) has **Unlock All Elements**, with how many are locked in a count badge,
  while the tab holds any locked element, so a locked piece covered by others is still reachable. livehuddle has no
  Layers panel and no element search, so this is its list.

## Locking

- **The selection toolbar** has a **Lock** button (padlock), beside Delete, on a single selection and on a
  multi-selection. Pressing it locks every selected element and deselects them.
- **The element menu** and **the selection menu** (a right-click on a selected element or a multi-selection) have a
  **Lock** row too.
- **`Cmd+Shift+L`** (`Ctrl+Shift+L`), the shortcut livediagram uses, locks the selection. With nothing selected it
  does nothing.
- Telemetry: `Element Locked` (type `Selection`) when a selection is locked, `Element Unlocked` (type `Single` or
  `All`) when one or all are unlocked.

## Share roles

| Action                               | Editor | Participant | Viewer |
| ------------------------------------ | ------ | ----------- | ------ |
| Lock, from the toolbar, menu or keys | Yes    | No          | No     |
| Unlock, one or all                   | Yes    | No          | No     |
| A press passes through a locked one  | Yes    | Yes         | Yes    |

- The buttons, rows and shortcut are gated on `can.level === 'edit'`. A Participant's or Viewer's right-click on a
  locked element opens its own short menu, less Edit Text.
- Server-side, a Participant's element op never changes `locked`: the participant content rule copies only a
  piece's own fields from what a Participant sends ([Share roles](../013-workspace/share-roles.md)), so `locked`
  stays as stored.

## Agents and the API

- `locked` is a stored field of every element type, so an edit operation's `set` may name it (lock with `true`,
  unlock by clearing it), the OpenAPI element schemas list it, and the document views print a `locked` flag after
  `alt=` ([Document views](../024-agents/blueprints/document-views.md) `VW14`).
- Agent changesets are **not refused** on a locked element: the lock guards the pointer against a stray drag, and
  an agent's edit is never a stray drag. There is no `element_locked` rejection code.

## Templates

A template's **Grass** pieces start locked: Garden Retreat, City Park, the homes' gardens and the Company Campus's
quad (`lockGrounds`, `packages/templates`). Each spans the plan under everything else, so it is the piece a stray
press between two others always grabs, and nobody means to move a lawn when they first open a Space. Every other
floor (rooms, paths, rugs, ponds) starts unlocked: those are the pieces people rearrange when they make a template
theirs. A Grass piece added from the palette starts unlocked too, so it can be placed and sized first. A template
whose ground is the canvas's own grass background (the Festival Field) has nothing to lock: the background never
moves.

## Stored locks from before

A tab saved before 2026-11-07, untouched since, may still carry `locked: true` on elements: those locks were set on
purpose by Editors and come back as locks. A tab's own `locked` (Tab Locking) is still dropped on read
(`dropRetiredLocks`, `packages/document/src/retired-locks.ts`).
