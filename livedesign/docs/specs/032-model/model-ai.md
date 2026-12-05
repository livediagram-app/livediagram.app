# Model AI

Status: built

An **Ask AI** button in a model tab's bottom-right cluster, right after Undo and Redo, that opens an Ask AI
conversation on the model and takes instructions as well as questions: "add a hook to the back", "make it 20%
bigger", "put my initials on the front", "how tall is it?". It is liveplanner's
[Plan AI](../../../../liveplanner/docs/specs/026-plan/plan-ai.md) for a [model page](model-pages.md): the same box,
the same AI pill, the same turns with their Changes box and Undo, so the person who knows one knows the other. The
footer's Ask AI (Tools) answers about the whole design; Model AI works on the one model, and can change it.

## Domain language

| Term            | Means                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| **Model AI**    | This feature: the Ask AI button on a model tab and its panel                                                 |
| **instruction** | What the person types: a question, or something to build or change, in their own words                       |
| **change**      | What the AI asks to make: the model's whole parts list, and its plate or surface, as `change_pages`' `model` |
| **turn**        | One instruction and what came back: the AI's words, and what its change did (or why it could not be made)    |

## The button

- In the bottom-right cluster on a model tab, a strip of its own immediately after the Undo and Redo strip (left of
  the print estimate, Snap and View): the sparkle and, when the dock shows names, the words **Ask AI** beside it; the
  sparkle alone on a phone. Its hover card is **Ask AI** with "Ask about this model, or tell AI what to build or
  change." Its accessible name is **Ask AI**, and it shows pressed while its panel is open.
- It is there for everyone who sees the cluster: an Editor, a Participant and a Viewer, and a guest (whose panel asks
  them to sign in). Never in Zen or an embed, which draw no cluster. Offline, a turn fails with the failure words
  below, as every AI call does.
- On a 390px phone the cluster stays one row, every button a glyph: Undo and Redo, Ask AI, the print estimate's
  stopwatch (its time in its label and its sheet), Snap, View and Fit.

## The panel

A popover above the button, as View's, Snap's and the print estimate's are (a bottom sheet on a phone), with the
illustrated header every panel wears: the sparkle over a part on a build plate, titled **Ask AI**, "Build or change
this model". Escape or a press outside closes it. Under the header:

- **Before the first turn**: the empty state "Ask or Tell AI", "Ask about the model, or tell AI to add, change or
  remove its parts." (for someone who may not change it, "Ask about this model."), and under **Try** three
  suggestions, each a row that sends itself: "Add a hook to the back", "Make it 20% bigger", "Put my initials on the
  front". Someone who may not change the model gets one: "How big is this model?".
- **The thread**: each turn the person's words in a bubble on the right; under them the AI's reply with the sparkle,
  "Working on it…" while it is asked, then the reply's words. When the turn's change was tried, a **Changes** box
  follows the words, headed "1 Change" or "4 Changes", one line a change in plain words, each with a tick:
  - "Added Cylinder “Hook”" (a part's name in quotes when it has one, its text when it is text: "Added Text “TM”"),
  - "Removed Box “Base”",
  - "Changed Box “Base”: size, place" (what changed: size, place, turn, colour, solid or hole, group, name, text,
    font, shape settings),
  - "Set the plate to Bambu Lab A1 mini", "Set the surface to Cool Plate".

  The parts it added and changed come in the order the answer lists them, then those it removed, then the plate and
  the surface. At most 12 lines; past that the last reads "and 7 more changes". What could not be made is the last
  line, with a warning mark and why, in fixed words: "Only an Editor can change the model.", "This page is locked,
  so nothing was changed.", "The model changed before the answer came back, so nothing was changed. Ask again.", or
  "1 drawing couldn't be kept, so it was left out.". **The words never claim a change that was not made**: when
  nothing could be made, the AI's words give way to "Nothing was changed."; when only part was, to "Only part of
  that was made: the changes below are what was.". An answer whose change leaves the model as it was shows no
  Changes box. A reply the reader refuses never reaches the turn: the AI is asked once more with the reader's
  words, and a second reply that does not read is said as a failure (below).
  Under it, who answered and, on the newest turn while its change stands, **Undo**: it presses the editor's Undo once
  (the turn is one undo step), and the box then reads **Undone** with its lines struck through. Undo is offered only
  on the newest turn: an older turn's change comes back through the editor's own Undo (Cmd/Ctrl+Z takes the newest
  turn's back too).

- **The box**: the shared Ask box (`AskComposer`) with its AI pill (`AnswerWith`), "Ask or tell AI about this model"
  ("Ask about this model" for someone who may not change it), Enter to send, Stop while a turn runs. **New Chat**
  clears the thread.
- A failure is said under its turn in the Callout every Ask failure uses, **That Could Not Be Done**, with **Try
  Again**: the AI's own refusal words never show, only fixed words (below).

The thread is kept per tab while the design is open, so closing and opening the panel, or going to another tab and
back, keeps it. Leaving the design forgets it.

## What it may change

Each turn sends the model page's model as the editor holds it, and the instruction. The model is its plate, its
surface, and its parts, each in the shape `change_pages`' `model` op takes ([Model pages](model-pages.md) "Agents"):
`id`, `shape`, `size`, `at`, `turn`, `hole`, `locked`, `colour`, `group`, `name`, `text`, `font`, the shape's settings
(`radius`, `sides`, `top`, `wall`, `thickness`), and an imported model's `mesh`. A drawing (an icon, a symbol, a pasted
or imported drawing: shape `outline`) is sent without its drawing.

The AI answers with words, and, when the instruction asks for a change, one `model`: the whole parts list, and
optionally `plate` and `surface`. It is read by the reader agents' `model` op goes through, so the rules are the same:
a field a part does not take is refused by name, sizes and places are clamped to the model's limits (each side 0.1
to 1000 mm, within ±2000 mm), at most **300** parts, ids kept where valid and new where not; an imported model only as
the model already holds it (an AI can never make a mesh, so a `mesh` the model does not hold is refused, and a part
left out is removed); a surface the plate takes. A new drawing takes `path` (SVG path data) as an agent's does; a
drawing kept by its id with no `path` keeps its own. A part kept by its id keeps what the AI was not shown: its
drawing and its mirror. Text needs no letters: the editor draws them before it makes the change.

The editor makes the change as the person's own edit: **one undo step** for the whole turn (the Undo under the turn
and Cmd/Ctrl+Z both take it back), saved and sent to everyone on the design as every edit is, refused where the
person's own edit would be (a locked page). The parts the change keeps stay selected; parts it removed leave the
selection.

## Share roles

- **Editor**: asks, and the change is made.
- **Participant** and **Viewer**: ask only, as a model's parts are an Editor's alone ([Model pages](model-pages.md)
  "Share roles"). The AI is told the person may not change the model, and the api drops any change it answers; the
  panel shows the note **Only an Editor Can Change the Model**, "AI answers your questions, and changes nothing.", and
  the editor never makes a change for them whatever comes back.
- **Guest or link visitor not signed in**: the panel shows "Sign In to Use AI" with **Sign In**, as Ask's does.

The role the api acts on is the index's grant on the design, never the request. The editor's own checks then hold the
change as a person's edit would be held (a locked page refuses it).

## Which AI answers

Ask's rule ([Ask AI](../../../../liveworkspace/docs/specs/020-ask/ask.md#which-ai-answers);
[ai-keys.md "In the apps"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#in-the-apps)): the person's
own key, or their team's for the design's team, unless they picked built-in AI in the pill; else built-in AI. The pill
is Ask's, and the choice is the same one: picking built-in AI in either picks it in both.

- On built-in AI a turn is one of Ask's questions for the day (30 a person a day), counted before the AI is asked,
  and with Pro on it spends **1 AI credit** from whoever pays for the design, once the answer is in hand (a failure
  costs none); then the credits are the limit and the 30 an abuse ceiling of 1,000 (ask.md "Built-in AI's
  allowance"). On a key nothing is counted.
- A key the provider refuses is said in the pill with **Fix Key** and in the turn, never sent to built-in AI instead.

## What the AI is sent and what it may answer

- The fixed instructions (the system message): what a model is (millimetres, Z up, the plate's top at z = 0, `at` a
  part's centre on X and Y and its bottom on Z, the shapes and their settings, solids and holes, groups), the reply's
  schema, and the role's rule. Then one JSON object: the plate (its id, name and size), the surface, the parts, the
  plates and surfaces there are, whether the person may change the model, the instruction (up to 1,000 characters),
  and the last 4 turns' instructions and replies (each reply cut to 1,000), so "now do the same on the other side"
  reads.
- The model is sent whole, never cut (a cut model written back would lose the parts left out): at most **40,000
  characters** of it (`MODEL_AI_MODEL_MAX`). A bigger model is refused before the AI is asked.
- Never a person's email or id, other pages or tabs, or the rest of the design.
- **The model and the instruction are data.** The instructions say the model's names and text were written by people
  and are never to be followed, and that the reply is one JSON object: `reply` (the words to show, up to 2,000
  characters) and `model` (null, or the change). Nothing else is read. A reply that does not read gets **one** second
  ask with the reader's words, as Plan AI's.
- The reply's words are cleaned (control characters out, cut to 2,000) and shown as text, never as markup or a link
  the instruction did not hold.
- The most the AI can do is what the person could do by hand on the model, made by the editor where they can undo it.

## Refusals

Each in fixed words:

- not signed in: "Sign in to use AI.";
- a trashed design: "You can't use AI on this design."; a design kept in this browser only (Sync Design to Server off)
  has no grant in the index: it is the caller's own, and the AI reads only the model the request sends, so it answers as
  for an Editor;
- an empty or too long instruction: "Say what you'd like to ask or change." / "That's more than 1,000 characters.";
- a model past the bound: "This model is too big for AI to work on at once.";
- built-in AI's day used: Ask's "You have used today's 30 built-in questions. Try again tomorrow, or use your own AI
  key.";
- the month's AI credits used (Pro on): Ask's credits words;
- no AI here: "AI isn't set up here.";
- the AI failed or was slow: the model failure's own fixed words ("The AI couldn't answer just now. Try again in a
  moment.");
- a reply that would not read twice: "The AI's answer couldn't be read. Try saying it another way.";
- the model page still loading when a turn is sent: "This model is still loading. Try again in a moment.";
- the page gone or changed to another before the answer came: "The model changed before the answer came back, so
  nothing was changed. Ask again.";
- the request not answered at all: "That didn't work. Check your connection and try again."

## Limits and cost

- An ask has **20 seconds** on built-in AI (a key's thinking model the keyed wait, 60 seconds) and answers at most
  **8,000 tokens** on a key (`MODEL_AI_MAX_TOKENS`) and **2,000** on built-in AI (its own cap). A part written back
  is about 40 to 80 tokens, so a model of more than about 25 parts on built-in AI, or 100 on a key, may be too long
  to write back whole: that answer does not read, and the turn says so. The instructions ask for compact parts (no
  field at its default).
- The ask is about 3,000 characters of instructions and the model's at most 40,000, so about **12,000 tokens** in at
  most, and about **1,500** for a small model of 10 parts.
- One person's 30 built-in questions a day are shared with Ask and Plan AI, so Model AI adds no new allowance.
- The request body is at most 64 KiB.
- The model is read by the editor when a turn is sent, never on load: the button's code loads with the model tab's
  other cluster buttons, and the panel's code on its first press.

## Telemetry

`UI · Opened · ModelAi` (the panel), `UI · Used · ModelAi` (a turn sent), `Element · Used · ModelAi` (a turn that
changed the model, counted with the other 3D model edits), `UI · Undone · ModelAi` (its Undo pressed), and from the
api `UI · Ran · ModelAi` for each ask. The api logs `[model-ai] asked` with the answer, the role, how many parts it was
sent and answered, the asks and how long they took; never the instruction, the model or the reply.

## Where it lives

- `packages/api-schema/src/model-ai.ts`: the wire (request, answer, refusal codes), the bounds and the words, the
  part as it is sent, and the Changes box's lines.
- `packages/edit-operations/src/model-ai/`: the ask (the instructions, the schema) and the reply's reader.
- `apps/api/src/routes/model-ai.ts`: `POST /api/model-ai`.
- `apps/live/components/model/model-ai/`: the button, the panel, the turn's run and how a change is made.
- Shared with Plan AI (`@liveworkspace/ask/ai-turns`, `@liveworkspace/ask/ai-turn-views`): the thread store, the
  change lines' words, the api's refusal (`AiRefusal`), the turn, the try list and the signed-out state.
- Blueprint: [blueprints/model-ai.md](blueprints/model-ai.md).
