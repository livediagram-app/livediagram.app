# Search and Ask

Status: **Search is built, not yet verified in a browser** ([Build plan](../005-project-roadmap/build-plan.md) step 8;
[blueprint](blueprints/knowledge-ui.md)): the universal search panel with This Knowledgebase as its first group; its
field stands at the head of the page tree. Ask (step 9) is its own change.

## Search

Owner, 2026-11-20: the sidebar's search is the **universal search**, with this knowledgebase's results first.

- **No second list of pages** (sweep 2026-11-21): the panel has no Pages or canvas-elements group and no Add to Canvas group; This Knowledgebase lists the pages and their passages.
- **Where it opens** (owner 2026-11-21): over the view showing. Ask and Insights stay behind it; only picking a page
  shows Pages, at that page.
- The search field at the head of the page tree, and Cmd or Ctrl K, open the universal search panel every
  liveworkspace editor has (Tools > Search…): one field over everything the person can reach. liveknowledge adds a
  source to it and puts that source first; it has no search dialog of its own.
- **This Knowledgebase** is always the first group: page titles first, then passages, each result showing the page,
  its breadcrumb, its verified state and the matching lines with the words marked. Enter on a result opens the page
  at the passage. While the field is empty the group lists the pages opened most recently (kept in this browser,
  eight a knowledgebase).
- Below it, in the panel's usual order: the person's other knowledgebases and items across the apps (the index),
  commands, settings and help. A result from this knowledgebase is never ranked below one from anywhere else, and
  the other groups never delay it: each source answers on its own and its group fills in when it does.
- Nothing matching in this knowledgebase shows the group with "No Pages Match" in one line, so it is clear the
  knowledgebase was searched, and the other groups follow.
- The index lives in the knowledgebase's Durable Object: an FTS5 table over each page's title and its writing split into
  **passages** (a heading and the blocks under it, at most 1,200 characters). The room rewrites a page's rows when
  its writing is saved, in the same transaction as the link table.
- **Scripts without spaces** (Chinese, Japanese, Korean, Thai, Lao, Khmer, Burmese): the index reads a run of
  them as one word, so a word typed in one of these scripts is looked for inside each title and passage instead, every
  word needed as before. Those results keep the order (titles, then verified pages) but have no ranking beyond it, and
  the words are marked wherever they appear. Ask and the conflict check still look in the index alone.
- Search needs no model and no key. It works for every role, signed in or through a share link, and Offline knowledgebases
  search in the browser over the same passages.
- **Bounds:** a query is at most 200 characters, returns at most 20 passages, and is rate-limited per caller. Indexing
  a save is linear in the page's length; a 100,000 character page must index within 50 ms of CPU (a test holds it).
- **By label** ([Page labels](page-surface.md#page-labels)): while the page tree's label filter is on, This
  Knowledgebase finds only the pages that carry any of its labels, and while the field is empty its recent pages are
  those pages too. The group's heading says so ("This Knowledgebase, Labelled Engineering, Onboarding") and carries
  **Clear Label Filter**, which clears the filter in the tree as well. Where no page of the labels matches, "No Pages
  Match" as before. The api takes the labels as `labels` (each a label's id or its name, ignoring case; any of them
  matches) and looks only at those pages' passages, so a filter never empties the twenty results the index answers; a
  label the knowledgebase does not have is `400 unknown_label`, naming the labels it has. An agent's search with a
  label that finds nothing is not recorded as a question nobody could answer: the rest of the knowledgebase was not
  searched.

- **From Explorer Home.** The **Ask Knowledge** widget reads `GET /api/documents/<id>/search` and `…/pages` from any
  app's Explorer, as the person, by the token the Inbox's cross-app verbs use (the workspace token traded for
  liveknowledge's). Nothing about the routes changes: they still check the person may read the knowledgebase.

## Ask

Ask answers a question in plain words from the knowledgebase's own pages, and says where each part came from.

- **Built-in AI, or your own key** (owner, 2026-11-21: "the ability to also use the built in AI we provide, OR use a
  custom key"). Ask runs on **built-in AI** by default: Cloudflare Workers AI through the api's `AI` binding, the
  model Describe to Set Up uses ([The model](describe-to-set-up.md#the-model)), billed to liveknowledge, with no key
  and no setup. A team that wants its own provider adds its **own key**, Claude's or OpenAI's
  ([Providers](#providers)), in **AI Settings**; once saved, everything that uses a model runs on it instead. A
  stored key that cannot be opened is refused ("Replace it in AI Settings"), never quietly swapped for built-in AI.
  Which AI answers is said inside Ask's question box, by its **AI pill** ([The question box](#the-question-box)):
  **Built-In AI** with no key, with **Setup Key** in its menu.
- **Choosing which AI answers** (owner, 2026-11-21: "on Ask, I want to be able to choose whether to ask my configured
  AI, or the built in AI"). Once a key applies ([Which key answers](#which-key-answers)), the AI pill's menu,
  **Answer With**, offers two: **Built-In AI** and the key that applies, named by whose it is ("This Knowledgebase’s
  Key", "Your Team’s Key", "Your Key") with its provider and model; the pill says the one in use ("Claude Fable 5.2
  (Your Team’s Key)"). On a server with no built-in AI the menu holds the key alone, and every question asks for the
  key, a Built-In AI choice kept from before included. The key is chosen
  until the person picks otherwise; the choice is kept per person, per knowledgebase, in this browser, beside the
  chats. Each question carries it (`ai: 'built-in' | 'key'`); a follow-up uses the choice in force when it is asked,
  so switching mid-chat applies to the next question. The server honours `built-in` even when a key is set, under
  built-in AI's caps ([Built-in AI](#built-in-ai)), and even when the stored key cannot be opened (the person asked
  for built-in AI, so nothing is swapped quietly); `key` with no key set answers on built-in AI, which is what the
  person sees. With a choice offered, each answer says on its trust line which AI answered ("Built-In AI", or the
  model). Draft a Page, the conflict check and Describe to Set Up keep the key first.
- **Built-in AI's bounds**, since liveknowledge pays for it ([Built-in AI](#built-in-ai)).
- **The key** is sent once over TLS to the api, encrypted with AES-GCM under the Worker's `AI_KEY_SECRET`, and kept in
  the knowledgebase's Durable Object. It is never sent back to any client: AI Settings shows only "Key Ending 4f2a", **Replace**
  and **Remove**. Logs and telemetry never hold it. A knowledgebase kept Offline has no Ask.
- **Model:** on built-in AI, `@cf/google/gemma-4-26b-a4b-it` (its thinking off), not a choice. On the team's key,
  Claude `claude-fable-5-2` by default (or OpenAI's most capable); AI Settings offers the provider's current models,
  since the team pays for what it uses.
- **Answering:** the api takes the question, finds the best passages with the search index (up to 12, verified pages
  first), and asks the model to answer only from them, citing each claim. The answer streams to the page. Each
  passage goes with its page's Health Score and word ([Verification](verification.md#health-score)), and the model
  is told to prefer passages from higher-scoring pages, and to say in the answer when what it relies on comes from
  a page whose health is Needs Work ("this comes from a page with a low health score"). The passages are chosen as
  before (verified first, then rank); the score is worked out from one read for the chosen passages' pages.
- **What an answer shows:** the answer with numbered citations, numbered **1 to n in the order they are first
  cited** (owner, 2026-11-21: "shouldn't the source be number 1, given there is only one source?"), whatever number
  the passage was sent to the model under: the stream's pieces, the finished answer and its Sources all use the same
  numbers, and so does each follow-up's own answer; a **Sources** rail with each cited passage, its page
  and who verified it when; a trust line ("Answered From 3 Verified Pages", or how many were unverified or due;
  not drawn under a Review Period of Never);
  **Found but Not Used** for a passage set aside because it is stale and disagrees with a newer verified one. A
  set-aside carries its reason; a bare mark with none (a small model marks any passage it skipped) sets nothing
  aside, so a page is never called Stale without a why.
- **It does not guess.** The model is told to say so when the passages do not answer the question or part of it. That
  part is recorded as an unanswered question ([Insights](insights.md)) and shown as a **Knowledge Gap** card
  with **Draft a Page** and, once it has an email of its own (the review emails are built; this
  one is not), **Ask <owner> to Write It**.
- **Scope:** an answer reads only pages the asker can open. A follow-up keeps the conversation (up to 10 turns).
  Chats are kept per person, per knowledgebase, in the browser ([The Ask view](#the-ask-view)).
- **By label** ([Page labels](page-surface.md#page-labels)): a question may name labels (`labels`, each an id or a
  name, ignoring case), and is then answered only from passages of the pages that carry any of them ("only
  Engineering pages"); `400 unknown_label` for a label the knowledgebase does not have. Each question carries its
  own, so a follow-up may widen or narrow it. A part such a question's pages do not cover is said in the answer as
  any gap is, but is not recorded as an unanswered question: the rest of the knowledgebase was not asked.
- **Bounds:** 20 questions a person an hour and 200 a knowledgebase a day (`ASK_*` limits, checked in the room),
  whichever AI answers, and on built-in AI the [Built-in AI](#built-in-ai) caps too; a question is at most 1,000
  characters; the passages sent are capped at 24,000 characters. A failed or refused model call says
  which (bad key, no credit, rate limit) in words, never a raw error.

### Asked from Slack or Teams

A question asked in a connected Slack workspace or Teams tenant ([Slack and Teams](chat-apps.md)) is this same Ask:
the same route inside the knowledgebase's room, under the linked account's own access and every limit above, its
gaps recorded as unanswered questions. Three things differ, each because no sign-in token of the person's comes with
it: it is answered from pages alone (no Sources), on the knowledgebase's own key or built-in AI (never a team's or a
person's shared key), and with the AI that applies (no Answer With choice). The answer is drawn as the chat's own
blocks, privately to the asker.

### Shared with Ask AI

The other apps' Ask AI ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md)) is built on the parts of Ask
that are not the knowledgebase's own, which now live in `@liveworkspace/ask`: the reply's reader and its citation
numbering (`askAnswerStream`, `parseAskAnswer`), the answer's parts and marked words (`answerParts`, `markedParts`),
the server-sent-events reader and the citation chip. Ask itself, its search index, trust, gaps and Sources rail are
unchanged.

## Which key answers

Owner, 2026-11-21: a person's and a team's own AI key, kept once in liveworkspace and used in every app
([liveworkspace/docs/specs/003-accounts/ai-keys.md](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md)).
The knowledgebase's own key stays, and comes first.

- **The order**, for Ask, Draft a Page and Describe to Set Up: the knowledgebase's own key (AI
  Settings), else its team's key (the knowledgebase's team, when the asker is a joined member), else the asker's own
  key, else built-in AI. Asking for built-in AI (`ai: 'built-in'`) skips the keys, as before.
- **The conflict check** runs in the background, with no asker whose request could prove who they are, so it uses
  the knowledgebase's own key or built-in AI only, never a team's or a person's.
- **Only a signed-in person's own request** reaches a shared key: the api forwards the person's access token to
  accounts, which checks it and their team itself (`aiKeyFor`). An API token, an agent, a workbench session, a guest
  or a link visitor gets the knowledgebase's key or built-in AI.
- **A shared key that will not open** is refused in words ("Your team's AI key could not be read. An admin can
  replace it in Settings, under AI." or "Your AI key could not be read. Replace it in Settings, under AI."), never
  swapped quietly for the next in line.
- **Accounts that cannot answer** (down, slow or rate limited) for a signed-in asker with no knowledgebase key: the
  call is refused ("Your AI key settings couldn't be reached just now. Try again in a moment."), never sent to
  built-in AI on a guess, since the person or their team may have chosen their own key. A server with no accounts to
  ask (self-hosted) has no shared keys.
- **The refusal names its reason** (`reason` beside `ask_unavailable`), and Ask, Describe to Set Up and Describe to
  Add Pages say that reason's words: the knowledgebase's own key ("This knowledgebase's AI key could not be read.",
  with Open AI Settings for an Editor), a team's or a person's shared key (the words above, with no button), or
  accounts out of reach (the words above, with Ask Again). Never another reason's words.
- **The plain key** is held in the one request's memory for the one call, never stored in the room.
- **Which is in use** is said in AI Settings ("Uses This Knowledgebase's Key", "Uses Your Team's Key", "Uses Your Key",
  "Uses Built-In AI"), with **Your AI Keys** linking to the shared Settings category (`?settings=ai`), and on Ask's
  AI pill, which names the key's model and whose it is ("Claude Fable 5.2 (Your Team’s Key)", "(Your Key)", "(This
  Knowledgebase’s Key)"). `GET ai` answers it as `uses` (`knowledgebase`, `team`, `personal`, `built-in`) with
  `usesModel` and its name `usesModelLabel`, and the key's provider `usesProvider` (a team's or a person's may be another than the knowledgebase's), read for the asker; the Insights overview does not ask accounts.
- **The source line** ([ai-keys.md "The source line"](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#the-source-line-aisource)):
  Describe to Set Up and Describe the Structure show the shared `AiSource` line in place of their own "Uses …"
  words (Ask says it with the AI pill in its question box, worked out from the same line): the mark, which key ("This Knowledgebase's Key", "Your Team's Key", "Your Key", "Built-in AI") with the
  model, and its action. On the knowledgebase's own key, **Change** is an Editor's and opens AI Settings; on the
  team's, the person's or built-in AI it opens Settings › AI over the view, and closing it reads `GET ai` again, with
  no reload. A key that fails says so on the line, with **Fix Key**.

## Built-in AI

Owner, 2026-11-21: Ask, the conflict check and Draft a Page run on built-in AI when the knowledgebase has no key, as
Describe to Set Up already does. **Built**, against the e2e stand-in; the live binding's stream is read in both shapes
Workers AI sends (`{ response }` pieces and chat-completion `choices[0].delta.content` pieces).

- **One path.** Everything that asks a model hands the same provider-neutral request to one call, whose provider is
  `built-in`, `anthropic` or `openai`. Built-in AI is never a provider a key can be saved for.
- **Ask streams on built-in AI** too: the binding is asked with `stream: true` and its pieces are read as they come,
  through the same answer reader as the providers' (markers renumbered, the form's tags held back).
- **Caps** (liveknowledge pays, so they are lower than a key's; each counted before the call, so a failed call still
  spent one):
  - **Questions:** 30 a person a UTC day across every knowledgebase (`ASK_BUILT_IN_PER_PERSON_PER_DAY`, counted per
    account as Describe's 10 are, so a new knowledgebase never buys more), and 100 a knowledgebase a day
    (`ASK_BUILT_IN_PER_KNOWLEDGEBASE_PER_DAY`), beside Ask's own 20 an hour and 200 a day. **Draft a Page** is one
    question against the same caps.
  - **Conflict checks:** 20 a knowledgebase a day on built-in AI (`CONFLICT_BUILT_IN_CHECKS_PER_DAY`; 50 on a key),
    still once a page per 10 minutes, 5 pairs a check, one call each.
  - **Describe to Set Up:** unchanged, 10 a person a day.
  - **With Pro on**, each built-in call also spends one of the owner's AI credits, and those credits are the limit
    people meet: the daily caps above become abuse ceilings ([Tiers](tiers.md) "Built-in AI on AI credits").
- **Each call** writes at most 2,000 tokens (`BUILT_IN_MAX_TOKENS`) and is given up after 60 seconds.
  - A fault reaching a cap's count refuses the call rather than lifting the cap.
- **Worst case a day** (every cap spent): a person, 30 questions and 20 Describe asks (10 suggestions, each up to two
  asks), 50 calls; a knowledgebase, 100 questions, 20 checks and 40 Describe asks, 160 calls.
- **Failures read in words:** "Built-In AI Is Not Set Up Here" (a deployment with no `AI` binding: an Editor is
  offered AI Settings to add the team's key), "You Have Used Today's 30 Built-In Questions" (try tomorrow, or add
  the team's key), "This Knowledgebase Has Used Today's Built-In Questions", and "The Built-In AI Could Not Answer"
  (try again in a moment). Never the binding's own words.
- **Under the e2e stack** the stand-in's `POST /workers-ai/run` answers built-in calls, streamed when asked, so no
  test reaches Cloudflare.

## Providers

Owner, 2026-11-20: a team may bring an **OpenAI** key instead of a Claude one. **Built** (the package, the api
and AI Settings; [blueprint](blueprints/knowledge-package.md) "Providers", "The OpenAI API"); no real model was
called for either provider, so the request and stream shapes are unverified against the live APIs.

- AI Settings asks first which AI: **Built-In AI** (the default, "Included", no key) or **Your Own Key**; for a key,
  the **provider**, **Anthropic (Claude)** or **OpenAI**, then the key and the model. A
  knowledgebase holds one provider and one key at a time; choosing the other provider replaces the key after a
  confirmation.
- Everything that uses a model runs on whichever is set, with the same behaviour, limits and words: Ask, the
  conflict check, drafting a page from a gap and [Describe to Set Up](describe-to-set-up.md), each on built-in AI
  when no key is set ([Built-in AI](#built-in-ai)). The interface says "your team's AI key" wherever it does not
  matter which, and names the provider where it does (a refused key: "OpenAI Did Not Accept the Key").
- The key is sealed and kept exactly as a Claude key is, with its provider beside it. The api calls only the chosen
  provider's own API host, and never sends a key to the other.
- The models offered are each provider's current general models, a short list kept in the knowledge package and
  checked against the provider's documentation when it is built; the default is each provider's most capable.
- The prompts, the fenced passages, the citation markers and the answer's tagged shape are the same for both; only
  the request and stream formats differ, behind one interface in the knowledge package.
- **In AI Settings:** two bordered rows, each a generic mark and the provider's name as text (no company's logo).
  With no key saved, choosing the other provider is at once. With a key saved it asks first ("Replace the Claude
  Key With an OpenAI Key?"); the saved key then stays in use until a key for the new provider is saved, and that
  save replaces it and returns the model to the new provider's most capable. Removing a key keeps the provider.
- **The api:** `GET ai` answers `{ provider, hasKey, keyHint, model, models, providers, builtIn }` (`builtIn`:
  whether this deployment has built-in AI); `PUT ai/key` takes
  `{ provider, key }` (no provider: the one already chosen); a model must be one of the stored provider's. A key
  stored before there was a choice reads as Anthropic's: the provider is one more row of the room's settings, and
  its absence is that answer, so no stored knowledgebase is changed.

## Sources

Owner, 2026-11-22 (Work Tracker 1364, "Ask Across Every App"): a team's knowledge is spread across its diagrams,
plans, decks and Spaces, so a knowledgebase may draw on the team's other items as **sources**. Ask, Insights and the
MCP `search_pages` tool (once `search_knowledge`) answer from pages first, then from sources, naming each source with a link that opens it
in its own app at the right place. The platform's half (the text door, the index's routes, the change signal) is
[knowledge-sources.md](../../../../liveworkspace/docs/specs/004-index/knowledge-sources.md).

- **What a knowledgebase reads** (AI Settings, [Sources in AI Settings](#sources-in-ai-settings)):
  - **This Knowledgebase**, always: its pages, as above.
  - **Connected Items**, on by default: every item a connected tab in the knowledgebase stands for (Connect File, a
    kit, or connected both ways from the item), in livediagram, liveplanner, livedocuments, livedesign and livehuddle.
  - **A Team Folder**, off by default: one folder of the knowledgebase's own team, with the folders inside it. Only a
    team's knowledgebase offers it.
    The default is pages and connected items, so nothing is read that nobody chose: connecting an item was a choice.
- **The source index.** The knowledgebase's Durable Object keeps each source's chunks (`source_passages`, an FTS5
  table beside the pages' with the same tokenizer), each with its item, its place and when it was read. Bounded:
  at most 200 chunks and 60,000 characters a source (the door's caps), at most `SOURCES_MAX` (100) sources and
  `SOURCE_CHUNKS_MAX` (6,000) chunks a knowledgebase; a source past the knowledgebase's cap is listed as Over the
  Limit rather than read.
- **Kept in step without polling.** A source is read when it joins (a connected tab added, the folder chosen), again
  when the index says it changed (gathered 60 seconds a source), and dropped when its tab is removed, it leaves the
  folder, it goes to the Trash, or the index no longer counts it as a source (a `404`). Each read is work the room's
  alarm owes (`knowledge_work` kind `source`: key `~sync` the look at the set, any other key one source's read),
  never done on a request, three a turn. A daily look reads the set of sources again, so a missed signal costs a day
  at most.
- **Answering.** A question searches the pages as before, then the source chunks with the same words (at most
  `ASK_MAX_SOURCE_PASSAGES` (6) chunks, 8,000 of the 24,000 characters), and only those of items **the asker can open
  themselves** are kept: the room asks the index once per question for the items the search found
  ([knowledge-sources.md "Each reader's own access"](../../../../liveworkspace/docs/specs/004-index/knowledge-sources.md#each-readers-own-access)).
  Pages come first in the passages sent; a source chunk follows them under its own number. A guest or a link
  visitor never reaches Ask; through search (a person or an agent without an account, a share link, a page's link or
  a Community post) gets pages alone, and so does a question under a label scope. With the index away, a question
  is answered from pages rather than refused.
- **Trust.** A source carries no Verified mark: the model is told each chunk is from another app's item
  (`app`, `item`, `as_of`), never verified, and to say in a few words when a claim rests only on one ("this comes from
  the Checkout Flow diagram, which nobody has verified here"). The trust line counts them apart ("Answered From 2
  Verified Pages and 2 Connected Items").
- **As of.** Each source citation says when it was last read; a source read more than `SOURCE_STALE_DAYS` (7) days
  ago says so in amber ("As of 12 Nov").
- **What an answer shows.** A source cited is a chip with its app's logo and the item's name ("Checkout Flow
  (livediagram)"); several chunks of one plan's cards read "Launch Plan (liveplanner), 3 cards". Its card in the
  Sources rail shows the app's logo, the item's name, the place (the tab, the shapes or cards), the chunk with the
  question's words marked, "Not Verified Here · As of 21 Nov", and **Open in livediagram**; pressing it opens the item
  in a new browser tab at the place: the shapes, the card, the slide passage, the text layer or the Space's note,
  under that app's [Cited by Ask bar](#where-a-citation-lands). On a phone the Sources rail sits under the answer, as
  for pages, and a chip brings its card into view there.
- **Where a citation lands.** The link is the editors' element deep link (`#t=<tab>&el=<element>`, `&item=<card>`)
  with `&ask=<question>&from=<knowledgebase id>` (further cited elements ride as `&els=`). The target app opens at the
  place with the first cited element selected (a card opens in its panel) and a slim violet bar across the top of its
  canvas, "Cited by Ask: <question>" with **Back to the Answer** (to the knowledgebase's Ask view) and a close button;
  the bar is the shared `AskCitationBar` (`@liveworkspace/workbench`), drawn by the shared corner actions every source
  app's editor shows. The reader's own access applies: someone who cannot open the item meets that app's usual
  not-found or sign-in.
- **Agents.** The MCP's and the CLI's `search_pages` (the tool once named `search_knowledge`) answers source chunks
  after the pages' passages, for an agent whose account can open them, as a `sources` list of `{app, item, itemId,
place, snippet, asOf}` with no trust: the search route's `sources` list, read on the same reach check. A search
  that finds a source is not logged as an unanswered question.
- **Bounds and cost.** A source chunk is ordinary passage text to the model, so a question costs no more than before:
  the passages sent are still capped at 24,000 characters. Built-in AI's caps and the shared key rules
  ([Which key answers](#which-key-answers)) are unchanged.
- **Telemetry.** `UI·Used·AskSourceCited` for an answer citing a source, `UI·Opened·AskSourceItem` for a cited item
  opened, `UI·Changed` with `SourcesConnectedOn`, `SourcesConnectedOff`, `SourcesFolderOn` or `SourcesFolderOff`, and
  `UI·Used·ConnectLikely`; never a name, an id or a word. Charted under Ask on the telemetry dashboard.

### Sources in AI Settings

- A **Sources** section after the model: "What Ask answers from. Each person gets answers only from the items they
  can open themselves; guests and people on a share link get answers from pages only." Then three rows:
  - **This Knowledgebase**, marked Always.
  - **Connected Items**, a switch, on by default: "The diagrams, plans, documents, designs and Spaces connected in the
    sidebar: their shapes, cards, slides and meeting notes."
  - **A Team Folder**, a team knowledgebase's only: a picker of the team's folders, None by default: "Everything in
    one of the team's folders and the folders in it." A personal knowledgebase has no such row.
  - Under them, the sources themselves, each with its app's mark, its name and its state: Read 21 Nov, Reading Soon,
    Over the Limit or Couldn't Read. The first 8 show, then "and 4 more". With none: "No connected items yet.
    Connect a file in the sidebar to add one."
- An **Editor** changes them; a Participant and a Viewer read On or Off and the folder's name. A knowledgebase kept
  Offline shows no Sources. `GET ai/sources` answers `{connected, folderId, folderName, teamId, items: [{itemId,
app, title, origin, state, chunks, readAt?}]}`; `PUT ai/sources` takes `{connected?, folderId?, folderName?}` (an
  Editor's; `folderId` null turns the folder off; a folder on a personal knowledgebase is refused) and answers the
  same. A folder change also pushes the knowledgebase's summary, so the index knows which folder it reads.

## Share roles

| Action                                | Editor | Participant | Viewer |
| ------------------------------------- | ------ | ----------- | ------ |
| Search                                | yes    | yes         | yes    |
| Search, Ask by label                  | yes    | yes         | yes    |
| Ask                                   | yes    | yes         | yes    |
| Add, replace or remove the key, model | yes    | no          | no     |
| Draft a page from a gap               | yes    | yes         | no     |
| See Sources and answers citing them   | yes    | yes         | yes    |
| Change Sources                        | yes    | no          | no     |
| Connect an unanswered question's item | yes    | no          | no     |

Ask through an anonymous share link is off: it would spend the team's key, or liveknowledge's built-in AI, for
strangers. Every role is answered from a source only when that person can open the item themselves; a guest, a
share link's visitor, a page's link and a Community post's reader get pages alone.

## The Ask view

- **Three columns** on a window at least 1,024px wide: the person's chats (**New Question**, then their chats under
  Today, This Week and Earlier, then **Completed Questions**), the conversation with the question field at its foot,
  and **Sources**. Narrower, they stack in that order with the chats folded under a **Recent** button, the
  Completed Questions group inside it the same way.
- **A chat** is one conversation: its first question names it, and pressing it opens it in the conversation with
  its answers as they were, to read or to continue. Chats are kept in this browser, per person and knowledgebase
  (`localStorage`, beside where recent questions were kept): each chat's turns with their answers and sources,
  50 chats at most, the oldest going first, and never more than about 1.5 MB in all.
- **Accept Answer** (owner, 2026-11-21: "always let me choose Accept Answer to move the chat into a collapsed
  Completed Questions category"): the latest answer of a chat, once it has ended with an answer, always offers
  **Accept Answer** in its footer, calm and first. Accepting moves the chat out of the dated groups into
  **Completed Questions**, a group closed by default that shows its count ("Completed Questions 3"), and the
  conversation returns to a fresh question field. For an Editor or a Participant, accepting also takes the chat's
  question and the gaps its answers named off Insights' unanswered questions: they are answered. A completed chat opens to read, with **Reopen** where the field
  was: Reopen moves it back among the dated groups and gives it the field again.
- **Delete** (owner, 2026-11-21): every chat, in the dated groups and in Completed Questions, has **Delete**, an icon
  button with a tooltip at the row's end (shown on hover or focus, always on touch). It asks first ("Delete This
  Question?", naming it, "This cannot be undone."), as deleting a comment does. Deleting the open chat returns the
  conversation to a fresh question field. It removes the chat from this browser; what Insights already counted
  (questions asked, pages answered from) stays, since those hold no asker.
- **The conversation.** A question is a dark bubble at the right. An answer is a white bordered card that streams
  in, then shows numbered citation chips (each goes to its source card and lights it), the trust line, an amber note
  for each part the pages do not cover ("One thing the knowledgebase does not cover."), and a footer: helpful, not
  helpful, **Copy Answer** and **Save as Page**. Under the footer, the platform's row of **Send to Plan** and **Send
  to Knowledge Base** ([Ask AI](../../../../liveworkspace/docs/specs/020-ask/ask.md) "Sending an answer on"; Work
  Tracker 1433): a card of each listed item (or one card of the whole answer), and the answer as written on a page of
  another knowledgebase, with no AI pass and no AI credit (Save as Page writes into this one). Each uncovered part also
  gets a **Knowledge Gap** card.
- **Answers and passages are text.** They are drawn as characters with the page's own marks (a citation chip, a
  matched word), never as HTML or Markdown.
- **No outside links in an answer** (security review, 2026-11-21): a page's writing could carry a prompt injection
  that has the model write a phishing link, so in an answer only this knowledgebase's own pages are pressable (its
  citation chips). A link the model writes to anywhere else, `https` included, is drawn as plain text: its words,
  then the address in brackets, never a link.
- **Sources** shows the passages of the newest answer, or of the answer a citation was pressed in. A source card
  (owner, 2026-11-21: "show a verified tick, or the absence of one... the bottom line is just one long line that gets
  cut off"), top to bottom:
  - its number (the answer's own, 1 first) and the page's title;
  - the page's path as a breadcrumb (Foundations / Colour) on its own line, the parents shortened from the start so
    the page's own name always shows; the headings above the passage follow it. A top-level page has no path line
    (its name is the title already), and a heading that only repeats the title is left out;
  - the passage with the question's words softly marked;
  - its **trust**, in the badges and colours of the page's meta row and Page Health: **Verified** (a green tick),
    then "21 Nov by Roger Blake" on the line, wrapping to a second line rather than cutting a name; **Review Due**
    (amber, "Last verified 8 Nov"); **Never Verified** (quiet slate, no tick, saying so); none at all under a
    Review Period of Never ([Verification](verification.md#under-a-review-period-of-never)). After it the page's
    **Health Score** and word ("Health 42, Needs Work", [Verification](verification.md#health-score)), in the word's
    colour, which an older answer kept in the browser without one leaves out.
    Pressing a card shows Pages at that page and passage. **Found but Not Used** follows, each card amber with a
    "Older Passage" pill and the reason under its passage, its trust in the same badges as a source, and no
    number, so it never shares one with a cited source. One with no reason (kept in the browser from before a
    set-aside needed one) is not shown.
- **Answer From** (Page labels): above the field, where the knowledgebase has labels, a quiet **All Pages** button
  (a tag icon and a chevron) opens a menu of the labels, each with a tick; with some chosen it reads **Only** and
  each label as a pill with a remove button ("Stop Answering Only From <name>"), and the next question is answered
  from those pages alone. The choice is this person's, per knowledgebase, kept while the browser tab lives, and
  applies to the next question asked, as the choice of AI does. Each answer asked under labels says so under its
  trust line ("From pages labelled Engineering").
- **The question box** (owner, 2026-11-24: "build the AI into the question box, the way Ask AI on livediagram does").
  The box is the composer every app's Ask AI uses ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md)
  "The tool", `AskComposer` in `@liveworkspace/ask`): the field on top, and under it, inside the same rounded box,
  the **AI pill** at the left and **Send** at the right. There is no separate AI line or picker under the box: the
  pill is where the page says which AI answers and where the person changes it.
  - **The field** takes 1,000 characters and counts from 900, in the box's lower row. Enter sends; Shift and Enter
    make a new line. While an answer streams the field waits and Send is **Stop**, which ends the request and keeps
    what had arrived. After ten turns the box gives way to a line saying to start a new question. Opening Ask does
    not move the caret into it (a phone would raise its keyboard over the chats); New Question stays in the chats.
  - **The AI pill** is livediagram's ([ask.md](../../../../liveworkspace/docs/specs/020-ask/ask.md) "Choosing which
    AI answers"): a sparkle and **Built-In AI**, or a key mark and the model with whose key it is; amber **Key Needs
    Attention** after the provider refused the key on the last question (or a stored key that will not open). It
    opens **Answer With**: Built-In AI ("Included, 30 questions a person a day") and, where one
    applies, the key ("Anthropic · Claude Fable 5.2 · No daily limits"), the one in use ticked. Its foot offers
    **Setup Key** with no key, **Manage Keys** with one and **Fix Key** after a failure, to whoever may change
    the key that applies: the knowledgebase's key opens AI Settings for an Editor; built-in AI, a person's own key or
    a first key open Settings › AI over the view. A team's key, or the knowledgebase's for a Participant or a Viewer,
    has no such action.
  - **With Pro on and built-in AI answering**, the box's foot says the cost ("Uses 1 AI credit · 480 left this
    month"); once the month is used the notice under the box says so instead.
  - Under the box, one quiet line: answers come from the knowledgebase and its connected items, so check the
    sources.
- **Save as Page** makes a subpage of a page the person chooses, titled from the question, holding the answer
  without its markers and a Sources list linking each cited page.
- **Draft a Page** makes a top-level page titled from the question whose first line is "Draft,
  Not Verified", then the question as a heading, then a draft from one more Ask call. If that call fails the page
  holds the mark and the heading alone. The draft's Ask call counts against the limits like any question. A title
  made from a question (here and Save as Page) drops a closing full stop, since a Knowledge Gap is a sentence and a
  title has none; a question mark stays.
- **The conversation lasts as long as the browser tab**: leaving Ask to read a cited page and coming back finds it,
  still streaming if it was. A reload starts a fresh field, and the chat is in the list with every answer that
  had ended.
- **When Ask is off:** not signed in (a share link's visitor included: **Sign In**), a knowledgebase kept Offline,
  or, on a deployment with no built-in AI, no key ("Built-In AI Is Not Set Up Here": an Editor gets **Open AI
  Settings**; anyone else is told to ask an Editor). A knowledgebase with no key is not off: built-in AI answers.
  Each says why, and each offers **Search the Pages**.
  Ask's own header has no Search the Pages button (owner 2026-11-22): only these states offer it.
- **The Ask gate** (owner 2026-11-21: "couldn't that have been a modal / drawer on mobile rather than another screen
  entirely"): pressing the Ask tab when Ask is off for not being signed in (or, with no built-in AI, for no key) stays on the knowledgebase
  and opens those same words in a dialog over it, a sheet on a phone. Its actions close it first (Open AI Settings
  opens over Pages). The key is read on the first press only, never on load. Ask's address followed from a link
  still shows them in the view.
- **Offline, in the footer** (owner 2026-11-21): a knowledgebase kept Offline keeps the Ask, Insights and Connect
  tabs, quieter and going nowhere. Hovering one (a long press on a phone, focus from the keyboard) shows "Ask Needs
  Syncing" (or "Insights Needs Syncing", "Connect Needs Syncing"), why ("This knowledgebase is kept in this browser. Ask, Insights and Connect require your content to be synced to our servers.") and **Sync
  Knowledgebase**, the Share dialog's sync in place. Once it lands the tabs open as usual.
- **A failure** is said in the answer's place in words with its next step: the key not accepted or the model not
  allowed (Open AI Settings for an Editor), no credit, the account's rate limit, Claude busy, a lost connection (Ask
  Again), a refusal, 20 questions in the hour, 200 in the day, and built-in AI's own ([Built-in AI](#built-in-ai)). Never a status, a code or the upstream's words.
- Helpful and not helpful are kept on the answer for the conversation and counted in telemetry, with no words. A chosen one colours its hand, filled (green for helpful, rose for not), not the button behind it.

| Action                                  | Editor | Participant | Viewer |
| --------------------------------------- | ------ | ----------- | ------ |
| Copy an answer, mark it helpful or not  | yes    | yes         | yes    |
| Accept an answer, reopen, delete a chat | yes    | yes         | yes    |
| Save an answer as a page                | yes    | yes         | no     |
| Send an answer on (plan, knowledgebase) | yes    | yes         | yes    |

## AI Settings

- A dialog of the knowledgebase, opened by **AI Settings** in the Ask view's and Insights' header. It is not a
  category of the Settings panel: Settings holds a person's own preferences on a device and an account, and has a
  copy on liveworkspace.app where no knowledgebase is open; the key and the model belong to one knowledgebase and
  are the same for everyone in it.
- It opens with **Which AI**: two stacked rows, each with a radio mark at its end (owner 2026-11-22: the dialog
  looked heavy), **Built-In AI** ("No key to add. Daily limits apply.", an "Included" pill)
  and **Your Own Key** ("Anthropic or OpenAI, billed to your team"). With no key saved Built-In AI is chosen;
  with one, Your Own Key. Choosing Your Own Key shows one card, a hairline between its parts: the **Provider** (a
  compact two-way switch, [Providers](#providers)), the key and the **Model**; until a key is saved built-in AI stays in use. Choosing Built-In AI with a key saved asks first
  ("Use Built-In AI Instead?") and removes the key. On a deployment with no built-in AI its row says "Not set up
  on this server" and cannot be chosen.
- For a key it shows the key's state as a small pill beside its heading ("No Key Yet", "Key Ending 4f2a"; "Key
  Added" to someone the ending is not told), a password field to add or **Replace** it, **Remove** (asked first), the **Model** and two sentences: the
  key is encrypted and never shown again, and the team pays its provider (named: Anthropic or OpenAI) for what it
  uses. On built-in AI: one line, that questions, conflict checks and drafts run on built-in AI with daily limits.
- The typed key is held only in the field. It is read once when sent and the field is cleared in the same turn,
  whatever the answer. It is never kept in the page's state, a browser store, a log, telemetry or an error message.
- An Editor has the controls; a Participant and a Viewer see the state and the model with none.
- On a phone it is a bottom sheet with a grab handle (a drawer), as every working dialog is.
- In the footer, left of **Done**, one line with a dot says which AI answers this person now, and **Your AI Keys** opens the shared Settings
  category ([Which key answers](#which-key-answers)): with no knowledgebase key, a team's or the person's own key
  answers before built-in AI.

## The views

- A knowledgebase has four views: **Pages** (the editor), **Ask**, **Insights**
  ([Insights](insights.md)) and **Connect** ([Connect](mcp-connect.md), owner 2026-11-21). They are four
  tabs at the left of the footer, **Pages | Ask | Insights | Connect** ([The page surface](page-surface.md) "The
  footer"), on a phone too. A person can hide **Connect** with the X it shows while open, for themselves in every
  knowledgebase; Settings brings it back ([Connect](mcp-connect.md) "Closing the tab").
- The view is in the address (`?view=ask`, `?view=insights`, `?view=connect`; none is Pages; `?view=ai`, its name before, still opens Insights), not the hash, which is the
  open page's. A reload keeps it, each change is a history entry, so Back returns to the view before, and each tab
  is a link.
- **A question from elsewhere.** `?view=ask&ask=<question>` opens Ask and asks the question once as a new one, then
  drops `ask` from the address (a reload asks nothing again). Explorer Home's **Ask Knowledge** widget opens it
  ([One Explorer "Widgets you add"](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#widgets-you-add)).
- Ask, Insights and Connect cover the canvas and the page tree, down to the footer; their header is the top row
  every view shares, with Share and the account button at its right end, as tall on a desktop as the page tree's
  head ([The page surface](page-surface.md) "The footer"). The editor under them takes no key, press or focus.
- **The way back** (owner 2026-11-25, Work Tracker 1467). A back chevron stands left of the view's name and its line
  in the header, the back bar's chevron ([Back bar](../004-interface-design/back-bar.md) "The header chevron"),
  named and carded **Back to Pages**, **Back to Ask**, **Back to Insights** or **Back to Connect MCP**. It returns to
  the view this one was opened from in this knowledgebase, as it was left: the open page and where it was scrolled,
  Ask's conversation, by taking the browser's Back over this view's own entry. Opened by its link, or from another
  knowledgebase, a view has nothing before it, and the chevron opens **Pages** (a history entry, as a footer tab is).
  It is navigation only: every role has it.
- Not offered in an embed, in zen mode, in a workbench, to a Community visitor or through a link confined to one
  page. A visitor's name card leaves them up (new-document-route.md).
