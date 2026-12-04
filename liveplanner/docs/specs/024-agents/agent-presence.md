# Agent presence

**Status: built.** The comment endpoints and their listing, comment token ids, agent presence in the api, the room
and the editor, and the CLI's `comment`, `presence`, `wait` and `watch`.

An agent acts as the person whose token it holds. People see its work and its comments as that person's, and its
presence as that person's agent, and comments are how people and agents talk on the canvas when nobody is chatting.

## Attribution

- An agent's changesets and comments carry the name and colour of the token's owner, and its presence the owner's
  colour and the name "{owner}'s Agent". "Webber changed 3 elements" reads the same whether Webber or his agent made
  the change.
- The token id is recorded on every changeset and comment for the audit trail (logs, `changeset ls`, revoking a
  token), and never shown as a name.

## Presence

- An agent at work appears in the tab's presence stack as an avatar of its own, named "{owner}'s Agent" ("Webber's
  Agent"), in its owner's colour and wearing the agent mark instead of initials, with an optional status line
  ("adding payment service"). Everyone on the project sees it, its owner included: when the owner also has the tab
  open, the stack shows the owner and their agent side by side.
- The status line shows in the avatar's hover card, its row in the Collaborators modal and its accessible name, never
  as text in the tab pill. Without one, the hover card and the row say "Working on this tab". The hover card and the
  row carry an "Agent" badge before the agent's level.
- An agent shows on one tab only: the last it read, changed or set presence on. Reading or changing another tab
  moves it there.
- It stays for a few minutes after it last read or changed the tab (`AGENT_PRESENCE_ACTIVITY_TTL_MS`), then leaves.
- Two tokens of one owner on one tab show as one avatar, with the status set last.
- A personal project's stack, otherwise hidden, shows while its owner's agent is present.
- The Collaborators modal lists an agent under its tab with its status line, offers no Follow, and leaves it out of
  the people count.
- The room recognises the owner's own sessions by a per-project tag derived from the owner id, held inside the room
  and never sent to a socket, so no owner id reaches the room.
- **Every changeset** applied or reverted with a token refreshes that token's presence on that tab for
  `AGENT_PRESENCE_ACTIVITY_TTL_MS`. A dry run or a refused changeset refreshes nothing.
- **Every read** of a tab with a token (`GET /api/projects/:id/tabs/:tabId`, any view, as the MCP and the CLI read a
  tab) refreshes it the same way, at most once per agent, project and tab every `AGENT_PRESENCE_STAMP_MS`: a read
  inside that window, on the tab the agent already shows on, writes nothing. A session's read refreshes nothing.
- An agent may set presence explicitly: `PUT /api/projects/:id/tabs/:tabId/presence` with `status` (up to 80
  characters), `focus` (up to 20 element ids, shown with a ring in the owner's colour) and `ttl` (up to
  `AGENT_PRESENCE_MAX_TTL_MS`). `DELETE` on the same path clears it. The agent holds no socket.
- The room keeps agent presence entries beside people's and expires them on their ttl. An agent's presence never
  holds an element, and never counts in a session's head count or a card that counts the room.

## Comments

- An agent comments through the comment endpoints; the comment's author is the token's owner.
- **The Inbox** ([Inbox reading "AI comments"](../../../../liveworkspace/docs/specs/004-index/inbox-reading.md#ai-comments)).
  An agent's comment is also stamped `agent`, the assistant's name (`itemAgentOf`: the MCP's client name, else the
  token's name, else its door), public like `ai`. It makes no Inbox entry unless the body asks for one:
  `needsResponse: true` on an add or a reply (a card thread's start or reply too), kept only on an agent's
  comment, lists the thread in the Inbox of the people it reaches as **Needs your response** until a person writes
  in it. A person's comment never carries either.
- The comment endpoints gain **reply**, **resolve** and **reopen** (today only add and delete exist), each relayed to
  the room as an `el-delta` like add. Agents and people use the same endpoints.
- An editor that may comment but not edit resolves and reopens through these endpoints, as it adds; an editor that
  may edit keeps the room and its save.
- `GET /api/projects/:id/comments?status=open|resolved|all` lists threads across tabs with their element's ref and
  label, so an agent can read the conversation without reading the tab. A Sheet cell's thread
  ([Cell comments](../029-sheets/sheet.md#cell-comments)) is listed on its own with its `cell` and, where the
  sheet is stored, its A1 (`cellRef`); add takes a `cell` beside the element, and the thread verbs find a cell's
  thread by its comment as they find an element's. It is not capped: it reads one tab at a
  time.
- An element's own thread is retired ([Plan mode](../026-plan/plan-mode.md#no-comment-thread-on-any-canvas-element)):
  add with no `cell`, and a reply on an element's thread, answer `400 element_comments_retired`; resolve, reopen and
  delete-own still work on a stored one, and the listing still reads it. The CLI's `comment add` and `comment reply`
  refuse without `--cell` before calling, pointing at `thread start` for a card.
- Agents cannot be mentioned. An agent that answers comments reads new ones as they arrive ([CLI](../015-api/cli.md)
  `wait --for comment`) or on its next read.
- **Generated by AI.** Every comment an API token writes is stamped `ai: true` by the comment endpoints, never taken
  from a request. It is public like the author's name: it survives every redaction, and the listing carries it (with
  `editedAt`), so `comment ls` marks an agent's comment `[AI]`. A whole-tab save (`rewriteCommentAuthors`) keeps a
  stored comment's mark and edit time as stored, whatever the save sends, and drops either from a new comment, as it
  does the token id (Work Tracker 920). A card thread's comments carry the same mark (`thread ls`), and `thread
edit` and `thread delete` change only an agent's. Delete-own on a tab's comment (a cell's or a stored element
  thread's) is the same for an API token: it removes only a comment marked `ai`, and a comment its person wrote by
  hand is refused `403 not_ai_comment`, so an assistant never removes a person's words, even its own person's.

## Token levels

**Status: Planned.** Not built yet; today a token is full or read-only, and a read-only token is refused every
write ([Public API and API tokens](../015-api/public-api-and-tokens.md) §3.4).

What an agent may do follows its token's [level](../013-workspace/share-roles.md#later), through the same gates
as a share link: reading needs read access; comments, session answers and presence need the participation gate
(`gateParticipate`); changesets need the edit gate. A participate token comments, takes part and sets presence and
submits no changesets; a view token reads and writes nothing, comments and presence included.

`gateParticipate` is the Participant check of [share roles](../013-workspace/share-roles.md): a token whose grant is
a Viewer's sets and clears no presence (403), however its own level reads, since a status line and focus rings are
put in front of everyone in the room. A read-only token is refused every write at the choke point.

## Limits

| Constant                         | Value  | Why                                                                        |
| -------------------------------- | ------ | -------------------------------------------------------------------------- |
| `AGENT_PRESENCE_TTL_MS`          | 30000  | An explicit set's default: outlasts the gap between an agent's commands    |
| `AGENT_PRESENCE_MAX_TTL_MS`      | 120000 | An agent that sets presence and stops refreshing leaves within two minutes |
| `AGENT_PRESENCE_ACTIVITY_TTL_MS` | 180000 | An agent stays a few minutes after it last read or changed the tab         |
| `AGENT_PRESENCE_STAMP_MS`        | 30000  | A burst of reads costs one room write per agent and tab                    |

## Observability

Logs `[agent-presence] set`, `[agent-presence] cleared`, `[agent-presence] expired` with the project, tab and token
id. Telemetry: category `Agent`, action `Present`, type the front door, counted once when a `PUT` creates an entry.
