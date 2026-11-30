# Knowledgebase for agents: blueprint

Derived from [Knowledgebase for agents](../knowledgebase-for-agents.md), with
[Insights](../../030-knowledgebase/insights.md) for suggestions and
[Verification](../../030-knowledgebase/verification.md) for trust. Built in step 13.

## Domain and naming

| Term           | Identifier                                                       | Meaning                                                                           |
| -------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Knowledgebase  | `document` in routes, tool names and `documentId`                | The api's and the index's word; every sentence a model reads says knowledgebase   |
| Page           | `tab` in the api's answers, `page` in tools and CLI              | One tab holding one article                                                       |
| Page reference | `pageNamed` (api), `pageRowNamed` (MCP)                          | A page's id, or its title when one page alone has it (case and spacing aside)     |
| Scope          | `AgentScope`: `read`, `suggest`, `write`                         | What a token may do in one knowledgebase                                          |
| Suggestion     | `KnowledgeSuggestion`, table `suggestions`, id `sg_` + 10 base32 | A passage replaced, or Markdown appended, waiting for an Editor                   |
| Trust fields   | `KnowledgePageTrust` (api), `TrustFields` (tools)                | `verified`, `verified_at`, `verified_by`, `review_due`, `stale`, `conflicts_with` |
| Review Period  | `KnowledgeReviewEvery` (api), `ReviewPeriod` (tools)             | `review_period`: `30 days`, `90 days`, `180 days`, `365 days`, `never`            |
| Agent name     | `X-Liveknowledge-Agent`                                          | The MCP client's name, as reads are counted under it                              |

## Modules

| Where                                                                                | What                                                                                      |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `packages/api-schema/src/knowledge.ts`                                               | The wire types of every route below                                                       |
| `packages/api-schema/src/agent-scopes.ts`                                            | `AGENT_SCOPES`, `isAgentScope`, `agentScopesFor`                                          |
| `packages/knowledge/src/page-markdown.ts`                                            | `markdownHeadings`, `markdownSection`, `cutMarkdown`, `replacePassage` (pure)             |
| `packages/edit-operations/src/pages/new-page.ts`                                     | `newPageFromMarkdown`: a page's tab from Markdown, for the api and the MCP                |
| `apps/api/src/knowledge/agent-access.ts`                                             | `withAgentAccess`, `tokenRoomRole`, `scopeRefusalOf`                                      |
| `apps/api/src/knowledge/agent-seen.ts`, `connected-agents.ts`                        | `agent_seen`, `noteAgentSeen`, `seenAgents`; `connectedAgents` (pure)                     |
| `apps/editor/components/insights/AgentCard.tsx`, `AiEditingLine.tsx`                 | The card's chips under AI Editing; the level and Change                                   |
| `apps/api/src/knowledge/suggestions.ts`                                              | The `suggestions` table's reads, the capped insert, the prune                             |
| `apps/api/src/knowledge/page-read.ts`                                                | `pageMarkdownOf`, `pageNamed`, `pageTrustOf`, `openConflictPages`                         |
| `apps/api/src/routes/knowledge-suggestion-routes.ts`                                 | Suggest, list, accept, dismiss                                                            |
| `apps/api/src/routes/knowledge-agent-routes.ts`                                      | The page tree, a page, the context, create, write, move                                   |
| `packages/agent-verbs/src/mcp/knowledge-schema.ts`                                   | The nine tools' input and output shapes                                                   |
| `packages/agent-verbs/src/mcp/server-instructions.ts`                                | `SERVER_INSTRUCTIONS`                                                                     |
| `packages/agent-verbs/src/knowledge/`                                                | `knowledgePath`, `trustFieldsOf`, `resultTrustOf`, `trustLine`: both doors'               |
| `packages/agent-verbs/src/verbs/knowledge.ts`                                        | The nine CLI commands as verbs                                                            |
| `apps/mcp/src/knowledge-read-tools.ts`, `knowledge-write-tools.ts`, `create-tool.ts` | The tools' handlers                                                                       |
| `apps/mcp/src/agent-name.ts`, `knowledge-client.ts`                                  | The client's name, remembered and sent                                                    |
| `apps/cli/src/commands/knowledge-export.ts`                                          | `export <knowledgebase> <dir>` (the file: `@liveknowledge/document`'s `pageFileMarkdown`) |
| `apps/cli/src/commands/knowledge-import.ts`, `zip-reader.ts`                         | `import <folder                                                                           | zip>` |

## Scopes

- `agentScopesFor({ readOnly, role })` (pure, no grant): a read-only token or a Viewer's role answers `['read']`;
  `participate` `['read', 'suggest']`; `edit` `['read', 'suggest', 'write']`. Nothing is granted per token (Work
  Tracker 1542): how far `write` reaches is AI Editing's (`agent-write-gate.ts`), the one control.
- **Retired storage**: `agent_grants (token_id PRIMARY KEY, scopes, updated_at)` is still made by the knowledge
  schema step (`knowledge-schema.ts`, so the step list is unchanged) and is never read or written. No migration:
  a room's SQLite keeps whatever rows it had, unread. Dropping it later is a schema step of its own.
- **Settled once a request**: `handleDocumentRequest` calls `withAgentAccess` (`knowledge/agent-access.ts`) before any
  route: for a token on a document path it sets `ctx.agent = { readOnly }`, with no read.
- **Narrowing**: `grantOn` (routes/context.ts) answers `role` (the narrowed one every gate reads), `personRole`
  (the person's own) and `scopes`. `roleUnderScopes`: with `write` the person's role; with `suggest` a
  Participant's at most; else a Viewer's. With scopes from the role alone, only a read-only token's `role` differs
  from its `personRole`. No route checks a scope of its own, but `POST pages`, which asks for
  `personRole === 'edit'` and `suggest`, and `move`, which lets a Participant's token move drafts.
- **A refusal that teaches**: `scopeRefusalOf` rewrites a bare `403 { error: 'forbidden' }` (or the rules'
  `read_only_token`) to `403 { error: 'scope_needed', needs: 'write' | 'suggest', scopes, message }` when the
  scopes held the token below its person's role, which is a read-only token alone: "This connection's token is
  read-only, so it reads the knowledgebase and changes nothing here. Connect again without Read-only access to
  suggest or change pages." Any other answer passes as it is. The code stays `scope_needed` for the clients that
  key on it; no message names a scope or a per-agent permission.
- **No grant route**: `PUT /api/documents/<id>/agents/<token>/scopes` is gone (404 as any unknown path), with its
  wire types and the OpenAPI entry.
- **Connections seen**: `agent_seen (token_id PRIMARY KEY, name, door, read_only, person_role, last_seen)`, schema
  step 13 (`agentSeenSchemaStep`), index on `last_seen`. `handleKnowledgeRoutes` notes a token after its gate
  (`noteAgentSeen`): one upsert whose `WHERE` lets it write only when the row is new, an hour old
  (`AGENT_SEEN_WRITE_GAP_MS`) or says something else, so a busy agent costs a statement a request and a write an
  hour. `name` is the reader's (`readerOf`), `door` `mcp`, `cli` or `token` (`doorOf` over `frontDoorOf`). Written
  through `knowledgeDb`: no edit. Pruned daily with the reads (90 days, `pruneAgentSeen`).
- **Connected Agents in `GET knowledge`**: `seenAgents` reads the rows of the last 30 days (`AGENT_SEEN_DAYS`), the
  latest first, 50 at most (`AGENTS_LISTED`); each row's `scopes` is `agentScopesFor({ readOnly, role:
  person_role })`. `connectedAgents` joins the reads counted under the row's name and appends any agent known only
  by its reads (no `door` or `scopes`). `id` is `stableHash('agent', token id)`; the token's id is never in the
  answer. Two tokens counted under one name show the same reads: reads are kept by name alone.
- **The editor's card** (`AgentCard`): no menu. Its chips are `agentAbilityChips(agent, level)`
  (`overview-words.ts`) over the live AI Editing level (`knowledgeSettingsStore.aiEditingOf`): **Reads**, then
  **Suggests Edits** with `suggest`, then with `write` **Edits Unverified Pages** (`unverified`) or **Edits Any
  Page** (`any`), none under `suggest`. `agentsUnderAiEditing(agents, level)` drops `write` from each row under
  `suggest`, so the Agents tile's "may write" counts the same. Under the cards `AiEditingLine` says the level and,
  for `askRights.manageAgents`, **Change** (`openAiEditing()`).
- **Tests' harness**: `makeTestRouteContext` gives a token `ctx.agent = { readOnly }` (its role then gives its
  scopes); `agent: 'stored'` leaves it to `withAgentAccess`, as a real request does.

## Suggestions

- **Table**: `suggestions (id, tab, agent, reason, kind, before, after, created_at)`, index on `tab`. Written
  through `knowledgeDb` (no write note: a suggestion is no edit).
- **Create** `POST pages/<page>/suggestions { reason, after, before? }`: role at least `participate` and an account
  behind the request. `reason` 1 to 500 characters; `after` not empty; the three together at most 20,000
  (`SUGGESTION_MAX_CHARS`). With `before`, the page's Markdown (`pageMarkdownOf`) must hold it in exactly one place
  (`replacePassage`: as written, else with any run of spaces and line breaks matching any other): `400
passage_not_found` or `passage_ambiguous`. The insert counts and inserts in one statement: at 50 pending
  (`SUGGESTIONS_MAX_PENDING`) it writes nothing and the route answers `409 suggestions_full`. Answers `201
{ suggestion, pending }`.
- **List** `GET suggestions`, and `suggestions` in `GET knowledge`: newest first, only those under 90 days old
  (`SUGGESTION_KEPT_DAYS`) and of pages the knowledgebase still holds.
- **Accept** `POST suggestions/<id>/accept`: role `edit`. Reads the page, applies `replacePassage` (or takes
  `after` for an append), and submits `{ article: { article: <flow>, markdown, mode } }` through `submitPages` with
  the acceptor as author: one write, relayed to open editors, the knowledge fields untouched. `409
suggestion_stale` when the passage is no longer in exactly one place or the page is gone; the row stays. On `200`
  the row is deleted and the answer is `{ tab: { id, rev } }`.
- **Dismiss** `POST suggestions/<id>/dismiss`: role `edit`; deletes the row; `204`.
- **Prune**, daily (`pruneKnowledge`): rows past 90 days, and rows whose page is gone.

## Agent routes

Each is one request for one tool. `<page>`, `parent` and `before` take a page reference; an unknown one answers
`404` (`409` in a body) `page_unknown` naming up to twelve pages, or `page_ambiguous` naming the ids. A link
confined to one page names it by id and reads any other as a plain `404`.

| Route                       | Reads and writes                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET pages`                 | The tab summaries (parent, knowledge fields and `updatedAt` are in them) and the open conflicts: no page body; `?names=1` adds one accounts read for the owners' names (`getParticipants`) |
| `GET pages/<page>`          | One tab, its backlink rows, the open conflicts, the verifier's profile; counts a read; `?heading=`, `?maxChars=`                                                                           |
| `GET context`               | The summaries, then one tab a context page (the budget bounds them), and the open conflicts; counts a read each; answers `role`, `scopes`                                                  |
| `POST pages`                | `newPageFromMarkdown`, `tabParentRefusal`, one tab insert, a `document-meta` relay; `id` and `pageIds` for an import                                                                       |
| `PUT pages/<page>`          | The article write (`handleTabPages`): its gate, `page_verified`, held paragraphs, its relay                                                                                                |
| `POST pages/<page>/move`    | `moveRefusal` (a `suggest` token: `verifiedInSubtree` over the summaries, no read), `pageMoveRefusal`, `withPageMoved`, `reorderTabs`, `writeTabParents`, a `document-meta` relay          |
| `GET search` (for an agent) | Adds `text`, `reviewAt` and `conflictsWith` to each result: one more statement, when there are results                                                                                     |

- `depth` is 1 at the top level (`pageTreeRows`).
- A new page's writing opens with its title as front matter (`withTitleFrontMatter`) unless the Markdown brings its
  own.
- **Conflicts** (`openConflictPages`, `knowledge/page-read.ts`): one `listConflicts` read (at most 50, newest first)
  gives every page's `conflictsWith`, `{ tab, title, question, foundAt }`, one entry a conflict (two passages of a
  pair asking the same question are one). A conflict either of whose pages the caller cannot read (`outOfScope`,
  or not the scoped page of a search) is skipped whole. The tools' `conflicts_with` is `{ page, title, question,
found_at }` (`trustFieldsOf`); the CLI's trust line adds ` on "<question>"` (`trustLine`).
- **A move with `suggest`** (`moveRefusal`): a Participant's full token (`suggest` without `write`) moves the page
  when `verifiedInSubtree` finds no page in it (pre-order over `pageTreeRows`) whose stored state is not
  `never-verified` (`trustState`, so a page verified before a Review Period of Never stays verified). Otherwise
  `403` `scope_needed`, `needs: "write"`, `page: { tab, title, state }`, message "This connection acts for a
  Participant here, so it moves only never-verified pages. <which>. Ask an Editor of the knowledgebase to move it."
  A Viewer's or read-only token gets the bare `403` that `scopeRefusalOf` words. A new parent notes a Moved update for watchers with `writerActor(writerOf(...))`,
  the agent's name.
- `page_verified`: an article write by a token on a page whose state is `verified`, `409`. `page_review_due`: the
  same on a page whose state is `review-due`. `never-verified` alone is written.

## MCP tools

- **Catalogue**: `MCP_TOOL_VERBS` (packages/agent-verbs `verbs/mcp-tools.ts`), the page tools first:
  `get_context`, `list_pages`, `search_pages`, `read_page`, `report_gap`, `create_page`, `suggest_edit`,
  `write_page`, `move_page`, then approval and a page's comments (`request_approval`, `list_page_comments`,
  `change_page_comments`, apps/mcp `page-feedback-tools.ts`); then `find_documents`, `create_document`, `rename_document`, `share_document`,
  `archive_document`, `unarchive_document`, `delete_document`, `restore_document`, `list_trash`,
  `list_templates`, `list_images`, `upload_image`, `delete_image`, `list_threads`, `change_threads`.
- **Removed**: `read_document`, `update_document`, `add_tab`, `write_article`, `search_icons`, `list_versions`,
  `restore_version`, `view_tab`, `view_live`, and the element schema resource.
- **Calls to the api, measured in `knowledge-tools.test.ts`**: one for each of the nine. `rename_document` and
  `delete_document` with `page` make two (the page tree, then the write). `create_document` makes one for the
  knowledgebase and its pages together.
- **Defaults**: `read_page` asks for 6,000 characters (`READ_PAGE_DEFAULT_CHARS`); `search_pages` answers 8
  results of the api's 20 (`SEARCH_DEFAULT_LIMIT`); `list_pages` 100 rows (`LIST_PAGES_DEFAULT_LIMIT`), with
  `under`, `limit`, `offset`. What is left out is counted (`left_out`, `more`) and every answer's `next` names the
  tool to call for it.
- **Errors**: a refusal the api worded is answered in its words (`apiRefusalOf`, packages/agent-verbs
  `api-refusal.ts`); a suggestion over 20,000 characters is refused before the api is asked.
- **The agent's name** (shared by every product's MCP, `@liveworkspace/mcp-kit/agent-name`, re-exported by
  `apps/mcp/src/agent-name.ts`; Work Tracker 1381): `agentNameOf` keeps printable ASCII, single spaces, 60 characters.
  `rememberClientName` (the kit's `/mcp` handler, beside the request under `waitUntil`) reads a copy of a POST `/mcp`
  body of at most 8,192 bytes, and for an `initialize` writes `agent-name:<sha256 of the token>` to `OAUTH_KV`
  for 200 days, unless it already holds that name. `clientNameFor` answers the handshake's name when this server
  saw it, else one KV read, asked once a request and only when a tool calls the api (`runWithClientName`); every
  api call carries it with `X-Liveknowledge-Client: mcp` (`withAgentHeaders` in `api.ts`). No name: the header is
  not sent and the api counts the read under "MCP".

## CLI

- Nine verbs in `VERBS` and `TOP_LEVEL` (`context`, `pages`, `search`, `read`, `new`, `suggest`, `write`, `move`,
  `gap`), each its tool's route and output without `next`; a knowledgebase is addressed as every command addresses
  one (one read to resolve an id, the library's list for a name).
- **`export <knowledgebase> <dir>`**: `GET pages?names=1`, `pageFilePaths` (a page's subpages in a folder of its
  name), then a page at a time: `GET tabs/<id>`, its pictures and cover (`pageFilePictures`, `GET /images/<id>`,
  each once an export), its file (`pageFileMarkdown` in `@liveknowledge/document`, the app's Markdown Folder's
  writer: front matter with the title, owner, last saved, verified and labels, the title as a `#` heading, then
  the writing; page links, `[[Title]]` and page addresses as relative links, `relativePagePath`; a zone's line
  gives way to the pictures in it, `zoneMemberIds`). A picture the api does not hand over as a picture is written
  as its address.
- **`import <folder|zip>`**: the files walked (or `openZip`, at most 200 MB and the engine's entry limit),
  `planImport`, the plan printed. Unless `--dry-run`: a new knowledgebase with no page (`POST /documents`) or
  `--to`, every page's id minted, then `POST pages` a page in plan order with `id`, `parent` and `pageIds`,
  twenty a batch (`IMPORT_BATCH_PAGES`), a line of progress a batch. A page the api refuses is left out with the
  pages under it; a `401`, `403` or `5xx` stops the import. A link between planned pages is written
  `[[Title]]`; a picture as its caption in italics.
- **The engine** (`@liveknowledge/knowledge-import` `markdown-folder.ts`): a file beside a folder of its own name
  is that folder's page when the folder has no `README.md` or `index.md`.

## Security and trust

- A token's scopes come from its kind and its person's role, settled by the api on every request; nothing a request
  sends can raise them, and no route grants them.
- The scopes and AI Editing are enforced in the api, where the token's holder cannot step round them; the MCP adds
  none. A Viewer's or read-only token never writes at any AI Editing level (`agent-writes.test.ts`, role tests).
- The agent's name is display only: it never gates anything, is cut to what a header carries, and the token it is
  remembered against is stored as its hash.
- A suggestion's Markdown is read when accepted by the same reader as any article write: no markup of its own.
- What a page says reaches a model as data: the server instructions and `read_page`'s description say so.

## Performance and limits

| What                            | Cost                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------ |
| A token's request on a document | No read: the scopes come from the token and the grant already held             |
| A token's knowledge request     | One guarded upsert of `agent_seen`: a row written an hour at most              |
| `GET pages`                     | The summaries (already read for the gate) and one read of at most 50 conflicts |
| `GET context`                   | One tab a context page: bounded by the 8,000 token budget; one conflicts read  |
| Accept                          | One page read, one article write                                               |
| A tool call                     | One api request; one KV read for the client's name                             |
| `export`                        | One page held at a time; a picture fetched once                                |
| `import`                        | One request a page; the engine reads a page's source when its turn comes       |

| Constant                      | Value    |
| ----------------------------- | -------- |
| `SUGGESTIONS_MAX_PENDING`     | 50       |
| `SUGGESTION_MAX_CHARS`        | 20,000   |
| `SUGGESTION_MAX_REASON_CHARS` | 500      |
| `SUGGESTION_KEPT_DAYS`        | 90       |
| `AGENT_NAME_MAX_CHARS`        | 60       |
| `AGENT_SEEN_WRITE_GAP_MS`     | 1 hour   |
| `AGENTS_LISTED`               | 50       |
| `HANDSHAKE_MAX_BYTES`         | 8,192    |
| `AGENT_NAME_TTL_SECONDS`      | 200 days |
| `READ_PAGE_DEFAULT_CHARS`     | 6,000    |
| `IMPORT_BATCH_PAGES`          | 20       |

## Observability

`[knowledge] suggested`, `suggestion accepted`, `suggestion stale`, `suggestion dismissed`, `page created`,
`page moved`, `scope needed`, `agent not noted`; `[pages-agent] refused` with `page_verified` or
`page_review_due`; `[mcp] client name
not remembered`, `client name not read`. Ids and counts, never a page's words. Each tool reports `Mcp·Used` as
every tool does.

## Testing

| Rule                                                                 | Test                                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Scopes by token kind and role alone                                  | `packages/api-schema/src/agent-scopes.test.ts`                                             |
| An Editor's agent under each AI Editing level; Viewer, read-only     | `apps/api/src/routes/agent-writes.test.ts`                                                 |
| Suggest, accept, dismiss by role; stale; the cap; the prune          | `apps/api/src/routes/knowledge-suggestion-routes.test.ts`                                  |
| The agent routes by role and scope; a page by title; `page_verified` | `apps/api/src/routes/knowledge-agent-routes.test.ts`                                       |
| `page_review_due`; Connected Agents per role; the hourly write       | `apps/api/src/routes/knowledge-agent-routes.test.ts`                                       |
| The card's chips under each level, no menu, the AI Editing line      | `apps/editor/components/insights/InsightsView.test.tsx`, `overview-words.test.ts`          |
| Sections, cuts and passages                                          | `packages/knowledge/src/page-markdown.test.ts`                                             |
| One request a tool, the name sent, trust fields, sizes, refusals     | `apps/mcp/src/knowledge-tools.test.ts`                                                     |
| `review_period` said once; no tool takes a review interval           | `apps/mcp/src/knowledge-tools.test.ts`, `packages/agent-verbs/src/verbs/knowledge.test.ts` |
| The client's name                                                    | `packages/mcp-kit/src/agent-name.test.ts`                                                  |
| The tools' words and shapes                                          | `packages/agent-verbs/src/verbs/mcp-tools.test.ts`, `mcp/schema.test.ts`                   |
| The CLI's commands                                                   | `packages/agent-verbs/src/verbs/knowledge.test.ts`                                         |
| Export, import, the zip reader                                       | `apps/cli/src/commands/knowledge-files.test.ts`, `zip-reader.test.ts`                      |
