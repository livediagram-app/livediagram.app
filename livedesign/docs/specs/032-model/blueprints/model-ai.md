# Model AI

The spec's [Model AI](../model-ai.md): the Ask AI button after Undo and Redo on a model tab, an Ask that takes
instructions as well as questions about the model page's model. The api asks the model and reads its reply into words
and at most one `model` change; nothing is made there. The editor makes the change through `useModelEditor`'s `edit`,
so it is an edit like the person's: one undo step, synced live, held by their role and the page's lock. Derived from
liveplanner's [Plan AI blueprint](../../../../../liveplanner/docs/specs/026-plan/blueprints/plan-ai.md), whose shape
it follows.

## Domain and naming

| Spec term   | Identifier                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| Model AI    | `ModelAi*` (types, components), `model-ai` (files, route, log fingerprint), `ModelAi` (telemetry type) |
| instruction | `instruction`                                                                                          |
| change      | `ModelAiChange` `{ parts, plate?, surface? }`                                                          |
| turn        | `AiTurnView` (`@liveworkspace/ask/ai-turns`), `ModelAiTurn` (an earlier turn as sent)                  |
| role        | `ModelAiRole`: `edit`, `participate`, `view`                                                           |

## Constants (`@livedesign/api-schema` model-ai.ts)

| Name                           | Value | Provenance                                                                         |
| ------------------------------ | ----- | ---------------------------------------------------------------------------------- |
| `MODEL_AI_INSTRUCTION_MAX`     | 1000  | Ask's question cap (`ASK_MAX_QUESTION_CHARS`), as Plan AI's                        |
| `MODEL_AI_MODEL_MAX`           | 40000 | characters of the model's JSON: about 12,000 tokens in, under every model's window |
| `MODEL_AI_TURNS_MAX`           | 4     | Plan AI's                                                                          |
| `MODEL_AI_TURN_REPLY_MAX`      | 1000  | Plan AI's                                                                          |
| `MODEL_AI_REPLY_MAX`           | 2000  | Plan AI's                                                                          |
| `MODEL_AI_BODY_MAX`            | 65536 | 64 KiB: the model's 40,000 plus turns and fields, as Plan AI's                     |
| `MODEL_AI_LINES_MAX`           | 12    | the Changes box's lines before "and n more changes"                                |
| `MODEL_AI_MAX_TOKENS`          | 8000  | on a key: a whole parts list of about 100 parts                                    |
| `MODEL_AI_BUILT_IN_TIMEOUT_MS` | 20000 | Plan AI's built-in wait; a key's is `AUTOMATION_KEYED_TIMEOUT_MS` (60,000)         |

Built-in AI's own cap (`BUILT_IN_MAX_TOKENS`, 2,000) holds over `MODEL_AI_MAX_TOKENS` there.

## The wire (`@livedesign/api-schema` model-ai.ts)

- `ModelAiPart`: `ModelPartSummary` plus `font` and `mesh`: `modelAiPart(part)` builds it from a stored `Part` (no
  `outline`, no `flip`).
- `ModelAiModel`: `{ plate: PlateId, surface?: SurfaceId, parts: ModelAiPart[] }`; `modelAiModel(model)` from a
  `Model` (the surface only when stored).
- `ModelAiRequest`: `{ designId, instruction, model, turns?, teamId?, ai?: 'built-in' }`.
- `ModelAiChange`: `{ parts?: Part[], plate?, surface? }`: what the reply set, parts as read (a kept drawing
  without its `outline`).
- `ModelAiResponse`: `{ reply, change: ModelAiChange | null, dropped: boolean, provider, role }`: `dropped` when the
  AI answered a change the role may not make.
- `ModelAiError` / `MODEL_AI_ERRORS`: `model_ai_needs_account`, `model_ai_invalid`, `model_ai_too_big`,
  `model_ai_no_access`, `model_ai_unavailable`, `model_ai_built_in_limit`, `model_ai_failed`, `model_ai_unreadable`,
  and the shared `ai_key_failed`, `ai_credits_used`, `ask_by_others_limit`.
- `MODEL_AI_WORDS`: each refusal's fixed words (the spec's "Refusals").
- `modelAiLines(before, after)`: the Changes box's lines, `{ text, ok: true }[]`: parts added (in the answer's order),
  removed, changed (by id: the fields that differ, named once each, in the order size, place, turn, colour, solid or
  hole, group, name, text, font, shape settings), then plate and surface. Past `MODEL_AI_LINES_MAX` the last reads
  "and n more changes". A part is named `<Shape> “<name or text>”`, or `<Shape>` alone. Linear in the parts (a map by
  id).

## The ask and the reader (`@livedesign/edit-operations` model-ai/)

- `modelAiRequest(ask, previous?)`: a `ModelRequest`: the system message (the data rule, what a model is, each shape
  and its settings, the reply's schema with an example, compact parts, the role's rule: a role that may not change it
  answers `"model": null`), and one user message `JSON.stringify({ plate: { id, name, width, depth }, surface, parts,
plates, surfaces, canChange, turns?, instruction, previous? })`, `previous` the reader's words when it is the second
  ask. `maxTokens` `MODEL_AI_MAX_TOKENS`, effort `low`.
- `readModelAi(text, ask)`: `{ answer: { reply, change, dropped } }` or `{ refused: message }`:
  1. The reply's JSON object (`readAiReply` of `@liveworkspace/automations`, the reply cut to 64,000 characters
     before it is read); none refuses ("the reply must be one JSON object").
  2. `reply` cleaned (control characters out, links the instruction lacked out, cut to `MODEL_AI_REPLY_MAX`).
  3. `model` absent or null: no change; words empty too refuses.
  4. A role other than `edit`: the change is dropped (`dropped: true`), unread.
  5. Otherwise `model` must be an object of `parts`, `plate` and `surface` only, setting at least one; read by
     `readModelFields` (pages/model-parts.ts, shared with `parsePagesRequest`'s `model` op): unknown fields, shapes,
     sizes, ids and the 300-part cap as an agent's. A drawing kept by id with no `path` (the sent model held that id
     as a drawing) is read with a stand-in path and answered without its outline, for the editor to keep its own.
  6. Then `applyModelChange` (shared with `applyPageChanges`) against the sent model: a `mesh` it does not hold, a
     surface the plate does not take. Any refusal refuses the reply with its words.

## The api (`apps/api/src/routes/model-ai.ts`)

`POST /api/model-ai`, in order:

1. Method and path (`405`, `404`).
2. A signed-in account: a guest `403 model_ai_needs_account`, nobody `sign_in_required`.
3. The body within `MODEL_AI_BODY_MAX` and an object (`400 model_ai_invalid`); `designId` an id; `instruction`
   trimmed, empty or past its cap `400` in its words; `model` read by `readSentModel` (`plate` one of `PLATES`,
   `surface` absent or one of `SURFACES`, `parts` a list of objects at most `MODEL_MAX_PARTS`), else `400`; its JSON
   past `MODEL_AI_MODEL_MAX` `413 model_ai_too_big`; `turns` read leniently (the last 4 pairs of strings).
4. `resolveDesignGrant` on `designId`: none or trashed `403 model_ai_no_access`; its level the role.
5. The AI by `openAiDraft` (`@liveworkspace/ask/server`): Ask's door (`personAiKey`, `env.AI`, `spendAsk` on
   `DESIGN_ROOM`, `askCreditsOf` for livedesign.app), built-in chosen by `ai: 'built-in'`.
6. Up to two asks (`ai.ask(request, { timeoutMs })`, `UI·Ran·ModelAi` each), the second with the reader's words.
7. On an answer, `ai.charge(AI_CREDIT_COSTS.ask)`; then `200` `ModelAiResponse`. A reply that never read `422
model_ai_unreadable`.

`openAiDraft`'s `ask` takes an optional `timeoutMs`, joined with the request's own signal (`AbortSignal.any`), so a
slow model is given up as Plan AI's is. The route logs `[model-ai] asked` with `answer`, `role`, `parts` (sent),
`answered` (parts in the change), `dropped`, `asks` and `tookMs`; never the instruction, the model or the reply.

## Shared with Plan AI (`@liveworkspace/ask/ai-turns`)

- `createAiThreads()`: a module store of threads by key (a tab), `subscribe`, `thread`, `start`, `update`, `clear`,
  `reset`, each thread at most `AI_THREAD_MAX` (30) turns, oldest first out.
- `AiTurnView`, `AiChangeLine`, `AI_NONE_MADE`, `AI_SOME_MADE`, `replyShown(reply, lines)`.
- `AiRefusal` and `aiRefusalOf(res, codes)`: a refusal the api names, with its words and a failed key (Model AI's
  client; Plan AI keeps its `DraftRefusal`, which also carries a tier limit).
- `AiTurn` (one turn: the bubble, the answer, the Changes box, who answered, Undo, the failure Callout), `AiTryList`
  (the empty state's suggestions), `AiSignedOut`; each takes a `marker` (`plan-ai`, `model-ai`) for its `data-*`
  hooks, so Plan AI's stay as they were.
- Plan AI's `plan-ai-thread.ts`, `plan-ai-lines.ts`, `PlanAiTurn.tsx` and `PlanAiPanel.tsx` use them.

## The editor (`apps/live/components/model/model-ai/`)

- `ModelAiButton`: its own `ClusterStrip`, one button (`data-model-ai`, sparkle, **Ask AI** while `useDockNames()`
  and not `useIsMobileViewport()`), the cluster's classes (`CLUSTER_CONTROL_REST`, pressed `bg-brand-100`), a
  `HoverCard`. Rendered by `CanvasChrome` right after `UndoRedoClusterStrip` on a model tab while Zen is off, loaded
  with `loadModelAiButton` (`lib/editor-deferred-code.ts`), as `ModelViewStrip` is. Opening tracks
  `UI·Opened·ModelAi` and mounts `ModelAiPanel` (its own deferred chunk, `loadModelAiPanel`) in a
  `ModelClusterPopover` (`modelAiHeroArt`, width 400, the composer as its footer).
- `ModelAiPanel`: a guest gets `AiSignedOut`; otherwise the role's note, the empty state with `AiTryList`, the turns
  (`AiTurn`, `marker="model-ai"`) and `AskComposer` with `AnswerWith` (`app="livedesign"`). The newest turn is kept in
  view while the thread is followed (the foot within 80 px).
- `model-ai-thread.ts`: `createAiThreads()` for model tabs, by tab id.
- `model-ai-client.ts`: `askModelAi(ownerId, body, signal)`: `POST /api/model-ai`, a refusal the api names thrown as
  the shared `AiRefusal` (`aiRefusalOf`: its words, and whose key failed).
- `model-ai-apply.ts`: `madeModel(current, change)`: the change on the model as it is now: each part kept by id keeps
  its drawing (`outline`, when the answer has none and the shape is the same) and its `flip`, and a text part whose
  words, face and mirror are unchanged keeps its letters; a drawing with no outline to keep is left out (a line says
  so). Then `withLetters(model, draw)` draws every text part still without letters (`textPartOutline`) before the one
  edit, so the turn stays one undo step (the overlay's `needsOutline` drawing stays for a face that failed to load).
- `useModelAiRun`: one turn at a time. It reads the model (`modelAiModel`), refuses a model past the bound or still
  loading, starts the turn (`UI·Used·ModelAi`), posts, and on the answer, unless the answer's role or the editor's
  forbids it, makes the change: the page must still be the one asked about (else the moved-on line), editable (else
  the locked line); `view.edit(() => next, 'ModelAi')` (`Element·Used·ModelAi`), steps 1 when the model changed. The
  lines are `modelAiLines(before, next)` plus any line for what could not be made; the words give way to
  `replyShown`. Stop aborts and drops the answer. The turn's Undo calls the editor's `onUndo` once, only on the newest
  turn (`UI·Undone·ModelAi`).

## Errors and edge cases

- The page in focus changes, or its tab, between asking and the answer: nothing is made, the moved-on line.
- A peer removes a kept drawing meanwhile: that part is left out, "1 drawing couldn't be kept, so it was left out.".
- The answer's change equals the model: no edit, no Changes box, the words stand.
- A text part's face fails to load: made without letters; the overlay draws them once the face loads (a second undo
  step, the only case).
- Stop mid-ask: the turn reads "Stopped. Nothing was changed."; New Chat waits while a turn runs.

## Security and trust

The role is the grant's; the instruction and the model go to the model fenced as JSON data with the data rule; the
reply is read by the agents' strict reader, its words cleaned and shown as text. No mesh can be named that the model
does not hold, so an AI can never reach another design's blobs.

## Performance and limits

- The editor reads the model (`modelAiModel`, linear in its parts) only when a turn is sent; `modelAiLines` and
  `madeModel` are linear in the parts (maps by id). 300 parts measure under 2 ms.
- The button's chunk loads with the model tab (beside `ModelViewStrip`); the panel's (the composer, the turn, the
  client) on the first press, never on another kind of tab.

## Testing

- `packages/api-schema/src/model-ai.test.ts`: `modelAiPart`, `modelAiModel`, every line kind, the cap, names.
- `packages/edit-operations/src/model-ai/*.test.ts`: the request (role, turns, previous), every reader path (no JSON,
  no words, null change, a role's drop, bad shape, unknown field, too many parts, a mesh invented, a kept drawing, a
  new drawing, a surface the plate lacks, a bad plate).
- `packages/ask/src/server/ai-draft.test.ts`: the ask's timeout.
- `packages/ask/src/ui/ai-thread-store.test.ts`, `ai-refusal.test.ts`: the store and the refusal reader.
- `apps/api/src/routes/model-ai.test.ts`: guest and nobody, method, body bounds, access, each role, the second ask,
  a reply that never reads, built-in's day, Pro's credit, a model failure.
- `apps/live/components/model/model-ai/*.test.ts(x)`: `madeModel`, the run per role (an Editor's change made as one
  edit, a Participant's and a Viewer's never, the locked page, the moved-on page, Stop, Undo, a refusal), and the
  panel's states (guest, Viewer, Participant, Editor, a turn with its Changes box).
- Plan AI's own tests stay as they were and pass on the shared parts.
