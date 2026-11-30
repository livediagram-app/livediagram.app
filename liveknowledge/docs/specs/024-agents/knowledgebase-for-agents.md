# Knowledgebase for agents

Status: **built** ([Build plan](../005-project-roadmap/build-plan.md) step 13), but for what
[What is built, and where it differs](#what-is-built-and-where-it-differs) lists.

The knowledgebase as agents use it: the MCP server and the CLI speak in pages, and every answer carries how far it
can be trusted.

## MCP tools

The platform tools every app has stay (find, create, rename, share, archive, delete and restore, with "knowledgebase" in their
words). The page tools replace livedocuments' element and page-layout tools:

| Tool                   | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_context`          | The knowledgebase's Always in Context pages as Markdown, in tree order, within the budget, each with its trust fields and any `conflicts_with`, with its Review Period (`review_period`) and its AI Editing (`ai_editing`, `ai_edit_unverifies`, `ai_editing_allows`). Call it first.                                                                                                                                                                                                                                                                                                          |
| `list_pages`           | The page tree: ids, titles, depth, verified state, owner, review date, any `conflicts_with`, and once for them all the knowledgebase's Review Period (`review_period`). A connected file in the sidebar is a row with `kind: "connected"` and its `app`, no trust; `read_page` does not read it.                                                                                                                                                                                                                                                                                               |
| `search_pages`         | Passages matching a query, each with its page, heading, verified state and date, `stale` and any `conflicts_with`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `read_page`            | One page as Markdown with the same trust fields, its backlinks, its subpages and its cover.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `create_page`          | A new page from Markdown under a parent. Never Verified.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `suggest_edit`         | A change to a page (replace a passage, or append) with a reason. Lands as a suggestion for a person to accept.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `write_page`           | Replaces a page's writing directly, and sets or removes its cover. Only for an Editor's connection, and only as far as the knowledgebase's [AI Editing](../030-knowledgebase/ai-editing.md) allows: nothing under Suggest Edits Only (the default), Never Verified pages under Edit Unverified Pages, any page under Edit Any Page. `after` (a heading's words) appends under that heading; `sentFrom` (with `create_page` too) ends the writing with a Sent From line back to another app's item and records the send ([send-to-knowledge.md](../013-workspace/send-to-knowledge.md#agents)). |
| `report_gap`           | Records a question the knowledgebase could not answer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `move_page`            | Moves a page, with its subpages, in the tree. With `suggest`, only where the page and every page under it are Never Verified; with `write`, any page.                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `request_approval`     | Puts a page Pending Approval for a person to approve or reject, or (`withdraw`) takes the request back ([Approval](../030-knowledgebase/approval.md)). Never approves.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `list_page_comments`   | The comment threads at a page's foot, open by default ([Comments on a Page](../030-knowledgebase/page-comments.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `change_page_comments` | Starts, replies to, resolves and reopens a page's threads, and edits or deletes the agent's own comments, each marked Generated by AI.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

- Scopes: `read` (get, list, search, read, report, list comments), `suggest` (plus create, suggest, request
  approval, change comments, and move a Never Verified page), `write` (plus write, and move any page). A connection's
  scopes follow from its token and its person's role alone, and nobody grants them (owner 2026-11-30, Work Tracker
  1542): a read-only token, or a Viewer's, holds `read`; a Participant's full token `read` and `suggest`; an
  Editor's full token all three. How far `write` reaches is the knowledgebase's [AI Editing](../030-knowledgebase/ai-editing.md),
  the one control of what agents may change.
- **Moving drafts with `suggest`** (owner 2026-11-24, [Moving pages with the suggest scope](#moving-pages-with-the-suggest-scope)):
  an agent that made pages with `create_page` arranges them with `move_page`.
- **What two pages disagree on** (owner 2026-11-24, [Conflicts for agents](#conflicts-for-agents)): every
  `conflicts_with` entry carries the open conflict's `question` and when it was found (`found_at`), beside the other
  page.
- **Health:** `get_context` (each page), `search_pages` (each result) and `read_page` carry `health: { score,
label, reason, factors }` beside the trust fields: the page's Health Score, 0 to 100, its word (`healthy`, `fair`,
  `needs-work`), its main reason, and each factor's `points` of its `max` with `raise` when short
  ([Verification](../030-knowledgebase/verification.md#health-score)). It is the same number a person sees in Page
  Health. The tools' descriptions and the server's instructions tell the agent to weigh a passage from a
  low-scoring page as less reliable, to prefer the higher-scoring page when two disagree, and to tell the person
  when an answer rests on a low-scoring page and why. `list_pages` does not carry it (the tree is read without the
  pages' signals); read or search a page for it.
- **Labels** ([Page labels](../030-knowledgebase/page-surface.md#page-labels)): `search_pages` takes `labels` (names,
  ignoring case) and finds only the pages carrying any of them ("only Engineering pages"); a name the knowledgebase
  does not have is refused, naming the labels it has. `list_pages` rows and `read_page` carry each page's `labels` by
  name (left out for a page with none), and `list_pages` takes the same `labels` to list only those pages. Agents
  cannot put labels on pages or make them yet.
- Every read is counted for [Insights](../030-knowledgebase/insights.md) under the client's name.
- Tool results are small by default (a passage, not a page) and name the next tool to call for more.

## Moving pages with the suggest scope

Moving a page changes none of its writing: its links keep working and it can be moved back. So an agent holding
`suggest` (a Participant's) may arrange the pages it drafts, the never-verified pages `create_page` makes, without
the `write` a rewrite needs (owner 2026-11-24).

- **With `suggest`**, `move_page` moves a page to another parent, to the top level or to another place among its
  siblings, when the page and every page under it are Never Verified. A page counts as Never Verified when nobody has
  ever verified it; under a Review Period of Never a page a person verified before verification was turned off still
  counts as verified, as AI Editing reads it. A connected file in the tree has no verification and moves as a draft does.
- **A Verified or Review Due page, or a subtree holding one, still needs `write`.** It is refused `403`
  `scope_needed`, `needs: "write"`, with a message naming the page that holds it back and its state: "This connection
  acts for a Participant here, so it moves only never-verified pages. \"Deploys\" is verified. Ask an Editor of the
  knowledgebase to move it." Where the page lands (a verified parent, say) does not
  matter: the verified page's writing does not change.
- **The person's role still bounds it**: an Editor's or a Participant's connection holding `suggest` moves drafts (a
  Participant moves pages in person); a Viewer's connection and a read-only one are refused, as before.
- **AI Editing does not bound a move at any level** ([AI Editing](../030-knowledgebase/ai-editing.md) "Moving and
  making pages stay by scope"): under Suggest Edits Only a `suggest` connection moves drafts, and a `write`
  connection any page, because no writing changes.
- **The move is the agent's**: a new parent is a Moved update to the page's watchers naming the agent for its person
  ("Claude for Priya Shah"), as a person's move names them ([Watching](../030-knowledgebase/watching.md) "Moved"); a
  reorder among siblings is not a move to watchers. The move stamps no Updated: the writing did not change.
- `get_context`'s `scopes`, the tool's description and the server's instructions list `move_page` under `suggest`.

## Conflicts for agents

The conflict check ([Insights](../030-knowledgebase/insights.md) "Pages that disagree") stores the question two
passages answer differently. An agent told to fix the knowledgebase needs that question, not only the page it
disputes, so it changes the passage that matters and does not guess (owner 2026-11-24).

- **Every `conflicts_with` entry** is `{ page, title, question, found_at }`: the other page, the question the two
  pages answer differently ("When do deploys go out?") and when the check found it (ISO). `get_context`,
  `list_pages`, `search_pages` (each passage, its own conflicts) and `read_page` carry it; a page with two open
  conflicts with the same page carries both, one entry each.
- **The CLI's `read`, `pages`, `search` and `context`** print each one after the trust: `CONFLICTS WITH "Holidays"
on "When do deploys go out?"`.
- **A connection sees a conflict only where it can read both pages**: a link confined to one page never learns of a
  conflict with a page it cannot read, nor its question.
- **The conflicts are read once a request**: the open conflicts (at most 50, `CONFLICTS_LISTED`) in one statement,
  whatever the number of pages, the same read the page refs came from.
- **Settling stays a person's**: an agent fixes a passage (`suggest_edit`, or `write_page` where it may), and a
  conflict closes by itself when either passage changes; Not a Conflict and Ask Both Owners stay in Insights.

## CLI

`liveknowledge` mirrors the tools: `pages`, `search`, `read`, `new`, `suggest`, `write`, `move`, `context`, `gap`,
`approval` (request_approval), `comments` (list_page_comments), `discuss` (change_page_comments),
and `import <folder|zip>` and `export <dir>` (a knowledgebase as a folder of Markdown, links relative), so a knowledgebase can be kept
beside a repository.

## Share roles

An agent has the role of the person or token it acts for: a Viewer's agent, and any read-only token, only reads; a
Participant's suggests; only an Editor's agent writes, and only as far as the knowledgebase's AI Editing allows. A
Participant writes pages in person ([Knowledgebases and pages](../030-knowledgebase/knowledgebases-and-pages.md#share-roles),
owner 2026-11-21), but every token of a Participant suggests and never writes, as before.

| An agent acting for          | Reads | Suggests, makes and moves drafts | Writes pages                |
| ---------------------------- | ----- | -------------------------------- | --------------------------- |
| An Editor (a full token)     | yes   | yes                              | as far as AI Editing allows |
| A Participant (a full token) | yes   | yes                              | no                          |
| A Viewer, or any read-only   | yes   | no                               | no                          |

## What is built, and where it differs

Built in step 13: the api's suggestions, scopes and agent routes, the MCP's tools, the CLI's commands. The detail is
the [blueprint](blueprints/knowledgebase-for-agents.md).

- **`report_gap` is registered with the tools that read**, after `read_page`: a read-only connection may call it.
- **A page is named by its id or its title** (where one page alone has that title), in every tool and command, and
  the api resolves it: no tool looks a page up first. `suggest_edit` names the passage as `old_text` and what
  replaces it as `new_text`; `read_page` takes `heading` or `max_chars` and sends the first 6,000 characters unless
  asked.
- **Every page and passage answer carries the trust fields**: `verified` (`verified`, `review-due`,
  `never-verified`, or `off` under a Review Period of Never, when there is no `verified_at`, `verified_by` or
  `review_due` and `stale` is false: [Verification](../030-knowledgebase/verification.md#under-a-review-period-of-never)), `verified_at`, `verified_by` (the verifier's name, on `read_page`, where the accounts service
  has one), `review_due`, `stale` (the review is due) and `conflicts_with` (the pages an open conflict names, each with the conflict's
  `question` and `found_at`: [Conflicts for agents](#conflicts-for-agents)).
- **The Review Period is the knowledgebase's, and no tool sets it.** `review_due` and `stale` are worked out from
  the knowledgebase's one period ([Verification](../030-knowledgebase/verification.md) "The Review Period") when an
  answer is made. `get_context` and `list_pages` (the CLI's `context` and `pages`) state it once as
  `review_period`: `30 days`, `90 days`, `180 days`, `365 days` or `never`, under which no page is `review-due` and
  none has a `review_due`. No tool or command takes a per-page interval; an Editor changes the period from
  Page Health (an Editor's full token may `PUT knowledge-settings`, which no tool wraps).
- **Scopes sit on the platform's tokens, which are read-only or full and nothing between.** A read-only token (the
  consent screen's choice, as before) holds `read`. A full token holds what its person's role gives: `read` and
  `suggest` for a Participant, all three for an Editor. Nothing is granted per token or per knowledgebase (owner
  2026-11-30: the per-agent **Allow Writing** on a connection's card, its route `PUT .../agents/<token>/scopes` and
  its confirmation are gone; the grants it stored, `agent_grants` in each room, are left unread). The scopes narrow
  the role the token's person holds before any route runs, so a Participant's token acts as a Participant in every
  route of the knowledgebase, and one with `read` alone as a Viewer. Sharing, archiving and deleting a whole
  knowledgebase are the index's, and take a full token as before.
- **A person's role still bounds the agent**: creating a page needs an Editor's agent holding `suggest`;
  suggesting, and moving a page whose subtree is all Never Verified, need a Participant's or an Editor's; a Viewer's
  agent only reads, whatever is granted.
- **`write_page`'s `cover`** ([The page surface](../030-knowledgebase/page-surface.md) "The cover") names its kind:
  a picture (`{ kind: "image", imageId, focus? }`), a theme gradient (`{ kind: "gradient", preset }`), an animated
  background (`{ kind: "animated", preset, colouring?, speed? }`) or `null`, with or without `markdown`; `read_page`
  answers the same shape. A cover alone is
  taken on any page; with `markdown`, the writing's rule below holds for the whole write. A cover it cannot take is
  refused (`invalid_cover`), naming what was wrong, and nothing is written. Every write here stamps the page as an
  agent's ([Verification](../030-knowledgebase/verification.md) "Made by a person or an agent").
- **AI Editing** ([AI Editing](../030-knowledgebase/ai-editing.md), owner 2026-11-23 and 2026-11-30) alone decides
  how far an Editor's agent writes pages; the person's role is the only other bound. Under
  **Suggest Edits Only** (the default) every token write of a page (`write_page`, a cover, the Pages route, a
  changeset, a version restore) is refused `ai_editing_suggest_only` (409); under **Edit Unverified Pages** the rule
  below holds; under **Edit Any Page** `write_page` and a restore rewrite Verified and Review Due pages too, and, with
  **Remove Verification When AI Edits** on, clear their verification. `get_context` names the level (`ai_editing`),
  the option (`ai_edit_unverifies`) and what this connection may do (`ai_editing_allows`). Only an Editor in person
  sets it; a token never does (`needs_a_person`).
- **Under Edit Unverified Pages, `write_page` is refused on a page whose state is Verified** (`page_verified`) **or
  Review Due** (`page_review_due`), whatever the connection holds, each refusal naming the setting. A page whose review is due is the one most likely to need a
  person's eye, and an agent's rewrite would bury what the review was for: the agent suggests the edit
  (`suggest_edit` stays allowed on both), and a person reviews, verifies or rewrites the page. Only a page never
  verified is written directly. A version restore by a token is refused the same way, and the person's own doors stay
  theirs: an agent never Verifies a page, nor accepts or dismisses a suggestion (`needs_a_person`, 403), whatever it
  holds. A token's realtime socket (its room ticket) joins at its person's level only when that is an Editor's, and
  watches otherwise, so no scope is passed over the room.
- **The room knows its connections by token** (`agent_seen`): each API token that calls a knowledge route is
  noted with the name it is counted under, how it connects (the MCP server, the CLI or the token directly),
  whether it is read-only, the role of its person and when it was last seen (to the hour). `GET knowledge` answers
  each with the scopes it holds now (from its token and its person's role). The token's id is never sent.
- **The agent's name** is the MCP client's `clientInfo.name` from the `initialize` handshake, cut to printable
  ASCII and 60 characters. The transport is stateless, so the name is remembered against the SHA-256 of the
  caller's token in the MCP's OAuth KV (200 days) and read back by each knowledgebase tool. The CLI's reads are
  counted under "CLI".
- **The tool descriptions tell an agent what to do** ("Call this first", "Prefer a verified passage"), as this spec
  asks, where the [MCP server](../015-api/mcp-server.md) spec's §4.15 has descriptions state facts only. A
  connector directory may flag them; the same guidance is in the server's instructions.
- **CLI**: `export <knowledgebase> <dir>` and `import <folder|zip>` take the knowledgebase and the folder as
  written here; `export --all --to <dir>` stays for a backup of every knowledgebase. `import` reads a Markdown
  folder and a Notion export. It refuses a Confluence export, which is HTML read through an inert DOM the CLI's
  runtime does not have, and leaves each picture as its caption, since the article Markdown the api takes has no
  picture form: both are imported in the app. `export` writes pictures as files under `pictures/`, and each page's file as the app's Markdown Folder does ([Knowledgebase export](../020-import-export/knowledgebase-export.md)): front matter, the title as a heading, then the writing.
- **Not built**: scopes on the OAuth consent screen beyond read-only or full; a suggestion's diff as removed and added lines (the card has `before` and
  `after`); the pages view of `@liveknowledge/document-views` still prints a page link's stored text, where
  `read_page` and `GET pages/<page>` print the linked page's current title.
