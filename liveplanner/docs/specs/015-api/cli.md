# CLI

`liveplanner` is one command of the npm package `liveworkspace` (`@liveworkspace/cli` in the repo, 0.4.0), which holds every app's command line ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md)); `liveplanner …` is `liveworkspace plan …`. It is the command line for plans. Every command below signs in through the browser, a device code or a token kept in the system's keychain, and is counted on the
dashboard. The help centre article is `/help/developers/cli/` (Developers).

`liveplanner` is a command-line front door to the api, built first for **agents** (a coding agent in a repo, a chat
agent changing a diagram while a person talks to it) and second for people (scripts, pulling projects to files).
With it an agent reads, builds, edits, comments on and reasons about projects, paying for context only when it
asks. It sits beside the [MCP server](mcp-server.md), not in place of it: the two are front doors to one set of
verbs, and the api owns every write ([Agents](../024-agents/README.md)). The research behind it is in
`docs/research/agent-cli/`.

## Principles

- **Remote-first.** Every command acts on the api. Local files are an explicit `pull`, `push` or `export`.
- **The api owns meaning.** Writes are [changesets](../024-agents/agent-changesets.md) compiled by the api; reads are
  [views](../024-agents/project-views.md) rendered by the api. The CLI parses, sends and prints, so an old install
  never writes the old way.
- **Context costs only when asked.** No definitions up front; short help; compact text by default.
- **Never interactive when piped.** A command whose stdin or stdout is not a terminal never prompts.
- **No whole-tab saves.** The CLI never writes a tab with the editor's whole-tab `PUT`. Tab content changes only by
  changesets, a new tab is a `replace` changeset on a new tab id, a tab is renamed through its name route
  (`PUT /api/projects/:id/tabs/:tabId/name`), and a new project is compiled by `POST /api/projects`.

## Commands

Resource, then verb. `el` is accepted for `element`. liveplanner makes projects, not docs, so there is no `doc` alias.

| Command                                                                             | Does                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project ls [query]`                                                                | Projects in the personal library and joined teams, newest first                                                                                                                                                                                    |
| `folder ls [--json]` / `folder create <name> [--in <f>]`                            | The person's folders as paths with their ids; a new folder, at the top of My Work or inside another                                                                                                                                                |
| `project view <project>`                                                            | The overview view                                                                                                                                                                                                                                  |
| `project create <name> [--tab <name>] [-f <file>\|--template <kind>]`               | A new project from elements or a template, compiled by the api                                                                                                                                                                                     |
| `project rename\|share\|rm\|restore <project>`                                      | As the MCP's verbs; `rm` moves to the Trash, there is no permanent delete                                                                                                                                                                          |
| `tab ls <project>`                                                                  | The project's tabs, each with its tab folder                                                                                                                                                                                                       |
| `tab view <project> [--tab <t>] [--view <name>] [--budget <n>]`                     | A view; the outline by default; `show` takes `--ref`, `find` `--text`                                                                                                                                                                              |
| `tab add\|rename\|rm <project> ...`                                                 | Tab lifecycle; `add` takes `-f` or `--template`, and `--folder` for a tab folder                                                                                                                                                                   |
| `tab folder <project> ...`                                                          | A tab into a tab folder (`--tab` with `--folder`) or out of one (`--loose`), a folder renamed (`--rename` with `--to`) or ungrouped (`--ungroup`), one change a run: the MCP's `change_tabs` ([Tab folders](../006-project/tab-folders.md#agents)) |
| `tab diff <project> [--tab <t>] --since <rev>`                                      | The diff view, computed by the CLI from its copy of the tab at that rev                                                                                                                                                                            |
| `tab render <project> [--tab <t>] --png <file>\|--svg <file>`                       | A preview image; prints the path and its size, never image bytes                                                                                                                                                                                   |
| `element set\|rm <project> ...`                                                     | One [edit operation](../024-agents/edit-operations.md) as a changeset; an `add` takes a whole element, through `changeset apply`                                                                                                                   |
| `item ls\|add\|set\|move\|rm\|hand-back <project> ...`                              | [Items](../026-plan/items.md) by number (`#12`); columns, types, fields by name                                                                                                                                                                    |
| `board add\|set <project> ...`                                                      | Add a Plan board, or change one's title, columns or card types ([Plan for agents](../026-plan/plan-agents.md#adding-a-board))                                                                                                                      |
| `board import <file> [--project] [--from] [--name] [--preview]`                     | Make a board from a Trello, Asana, Jira or Linear export ([Importing from another tool](../026-plan/tracker-import.md#agents))                                                                                                                     |
| `type ls\|apply <project> ...`                                                      | Card types, and changes to them from a JSON file ([Plan for agents](../026-plan/plan-agents.md))                                                                                                                                                   |
| `sheet ls\|get\|set\|add\|insert-rows\|insert-cols\|rm-rows\|rm-cols <project> ...` | Sheets: list, read cells by A1, set cells (or `--csv`), put one on a tab, insert or delete rows and columns ([Sheet store](../029-sheets/sheet-store.md#agents))                                                                                   |
| `form get\|add\|change\|share <project> ...`                                        | Forms: read one, add one from a starter or `--from` JSON, change it from a JSON file of changes, publish, close or delete its link ([Forms](../030-forms/forms.md#agents))                                                                         |
| `changeset apply <project> [--tab <t>] -f <file>\|-` (`edit`)                       | Many edit operations, or a `replace`, as one changeset                                                                                                                                                                                             |
| `changeset ls\|show\|revert <project> [<changeset>]`                                | Recent changesets and their revert                                                                                                                                                                                                                 |
| `comment ls\|add\|reply\|resolve\|reopen <project> ...`                             | Threads ([Agent presence](../024-agents/agent-presence.md#comments)), by element ref                                                                                                                                                               |
| `thread ls\|start\|reply\|resolve\|reopen\|edit\|delete <project> ...`              | A card's comment threads ([Plan for agents](../026-plan/plan-agents.md#comment-threads)), by card number and thread id or title                                                                                                                    |
| `rule ls\|get\|add\|set\|on\|off\|rm\|duplicate\|test\|run\|log <project> ...`      | A plan's [Automations](../026-plan/automations.md#agents-and-the-cli) rules: list, read, change from JSON, test and run on a card, the Audit Trail                                                                                                 |
| `presence set\|clear <project> [--tab <t>] [--status ..] [--focus ..]`              | The agent's presence                                                                                                                                                                                                                               |
| `wait <project> --for comment\|change [--timeout <s>]`                              | Blocks until it happens, prints it, exits                                                                                                                                                                                                          |
| `watch <project>`                                                                   | Streams changes, one line each, until interrupted                                                                                                                                                                                                  |
| `pull <project> [--to <dir>] [--force]` / `push <file>`                             | Sync one project to a file and back                                                                                                                                                                                                                |
| `export --all --to <dir> [--format json,svg,png,md]`                                | Every project to files                                                                                                                                                                                                                             |
| `workbench open <project>\|--workspace [--folder <f>] [--tab <t>] --origin <o>`     | A single-use link that opens the project, or the whole workspace (on Home, or a folder), live in a paired workbench                                                                                                                                |
| `workbench pair --origin <origin> [--name <name>] [--workspace]`                    | Pairs the token with a workbench, approved once in the browser; `--workspace` asks for the whole workspace                                                                                                                                         |
| `template ls\|view`, `schema [kind]`                                                | The catalogues and the element format, from the api                                                                                                                                                                                                |
| `guide [topic]`                                                                     | How-tos: `build`, `edit`, `views`, `comments`, `collaborate`, `workbench`                                                                                                                                                                          |
| `skill print\|install --to <dir>`                                                   | The agent skill file                                                                                                                                                                                                                               |
| `api <method> <path> [--body <file>\|-]`                                            | Any api route, authenticated; the escape hatch                                                                                                                                                                                                     |
| `auth login\|status\|logout`                                                        | Credentials                                                                                                                                                                                                                                        |

**Pictures.** `image add <project> <file or https URL>` (with `--name <n>`) uploads a picture for the plan's cards,
as the MCP's `upload_image` does ([MCP](mcp-server.md#45b-upload_image-pictures-for-a-plans-cards)), and prints its
id; `item set --fields <field>=<id>[,<id>]` then places it on an Image field, a Several Images field or Attachments,
`--remove <field>=<id>` takes one off, and `<field>=` empties it. `item ls` lists each picture as its id and a link
on the CLI's host that its token reads.

**Flags.** `item add` and `item set` take `--fields flagged=true` to flag a card ([Flags](../026-plan/items.md#flags)),
`item set --fields flagged=false` or `--clear flagged` unflags it, and `item ls` ends a flagged card's line with
`flagged`, as the MCP's `change_items` and `list_items` do ([Flagging a card](../026-plan/plan-agents.md)).

**Cards handed to an assistant.** `item ls --handed-to-me` lists only the cards handed to this token's assistant,
`item set <project> #12 --fields assignee=me` takes one, `item hand-back <project> #12` hands it back to the token's
person, and `item ls` ends a card handed to an assistant with its name ("→ Claude (Thomas)"), as the MCP's do
([Cards handed to an assistant](../026-plan/plan-agents.md#cards-handed-to-an-assistant)).

**Item filters.** `item ls` takes `list_items`' filters: `--type` and `--status` (each repeatable), `--query`,
`--updated-since` and `--include-closed`. It lists every card unless `--query` or `--updated-since` is given; then a
closed card is left out unless `--include-closed` is, or `--status` names its column, and a last line counts them
([What list_items leaves out](../026-plan/plan-agents.md)).

**Addressing.** `<project>` is a project name, an id prefix, or a pasted liveplanner URL; an ambiguous one is refused
with the candidates. A share-link URL acts through that link: each request of the command carries its code. A
pulled file's path reads its views offline. `--tab` takes a tab name or id prefix and defaults to the first tab.
Elements are [refs and selectors](../024-agents/edit-operations.md#selectors); the comment verbs take the ref of the
element whose thread they act on, and `--cell <A1>` on a Sheet for a cell's thread
([Cell comments](../029-sheets/sheet.md#cell-comments)).

**Files.** `-f <file>` holds edit operations, elements, or a `replace` body, told apart by their content; a file
that is none of them is refused.

**Changeset writes** (`element`, `changeset apply`, `tab add`, `push`) accept `--dry-run` (the plan, nothing
written), `--summary <text>`, `--base <rev>`, `--strict` and `--wait-held <seconds>`. The base defaults to the agent's
last read of that tab: the CLI keeps a local copy of each tab it reads and sends its revision with the fingerprint of
every element, so the api can tell whether what the changeset targets changed since. The same copies give
`tab diff`.

**Ending.** Ctrl-C and SIGTERM (what a process manager sends) end a long command (`watch`) the same way: the work under way finishes, then the process exits within `EXIT_GRACE_MS` (250 ms), whatever a closing socket still waits for.

**Waiting.** `wait --for change` treats a burst of edits as one change. When `--timeout` passes, `wait` prints that
nothing new happened and exits 0. A timeout is at most 2,147,483 seconds (about 24 days, the longest a timer runs); a
longer one is a usage error (exit 2), never a wait that ends at once.

**Provenance.** A project the CLI creates records `source: 'cli'`. Made by AI does not count it: a person directing
an agent through the CLI is designing their own diagram.

## Help

- `liveplanner --help` lists the resources, how to address things, the output rules and four starting commands,
  within `HELP_TOP_MAX_TOKENS`.
- `<resource> --help` lists its verbs in a line each, within `HELP_RESOURCE_MAX_TOKENS`.
- `<resource> <verb> --help` gives usage, flags, two examples and what it prints, within `HELP_VERB_MAX_TOKENS`.
- `guide <topic>` and `schema <kind>` carry the depth, so it is paid for only when needed.
- `skill print` prints a `SKILL.md` whose frontmatter (about 60 tokens) says when to use the CLI and whose body
  points at `guide`, and at `guide workbench` when a message carries a `[liveplanner]`
  [selection reference](../013-workspace/workbench-embeds.md#the-selection-reference). `skill install --to <dir>`
  writes it into that agent skills directory; without `--to` it lists the common ones.
- Help, guides and the skill come from the verb catalogue; templates and the element format (`schema`) come
  from the api. Tests hold each within its budget.

## Output

- **stdout carries data only**; hints, warnings and update notices go to stderr.
- Compact text by default. `--json` gives the same data as JSON; `--json <fields>` picks fields; `-q` prints only
  refs or ids.
- Every write prints its result lines ([Edit operations](../024-agents/edit-operations.md#results)): what changed,
  the revision, the changeset and the revert command.
- Lists end with one line saying what was left out and how to see it, never silently cut.
- Errors name what was wrong, the valid values or candidates, and one runnable fix.

## Exit codes

| Code | Meaning                                                          |
| ---- | ---------------------------------------------------------------- |
| 0    | Done                                                             |
| 1    | Rejected: the input was understood and refused (`invalid_value`) |
| 2    | Usage: the command line does not parse                           |
| 3    | Not found or ambiguous: a project, tab or ref                    |
| 4    | Not signed in, or not permitted by the token's role              |
| 5    | Conflict or held: re-read, then retry                            |
| 6    | Rate limited                                                     |
| 7    | Network or server failure                                        |

## Authentication

In order of precedence:

1. **`LIVEWORKSPACE_TOKEN`**, then **`LIVEPLANNER_TOKEN`**, an `lwt_` token (or an `lvd_` one carried over from the old livediagram.app) from the environment: agents, CI, sandboxes. There is no `--token` flag;
   it would land in shell history and transcripts.
2. **The stored credential** of the active profile, from `auth login`.

- `auth login` runs OAuth 2.1 with PKCE through liveworkspace's one MCP, the authorisation server
  ([MCP server](mcp-server.md) §3, `../../../../liveworkspace/docs/specs/021-mcp/mcp.md` "The app MCPs fold in") with a loopback redirect, and stores the minted `lwt_` token. `--device` uses the
  device authorisation grant for machines without a browser. `--with-token` reads a token from stdin, for hosts that
  do not run the one MCP. It signs in as the `liveworkspace-cli` client, so the token is named "liveworkspace CLI" and one sign-in serves every app ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#sign-in)); its work shows as its owner's. A new login on a
  profile that holds a token revokes the old one once the new one works.
- The token goes in the operating system's own store, through the system's own tool and never native code, under the service `liveworkspace`: the
  macOS Keychain (`security`), the Secret Service on Linux (`secret-tool`), and on Windows a token sealed for the user
  with DPAPI (PowerShell). The token reaches the tool on stdin, never on a command line another process can read.
  Where the tool is missing or refuses, the token goes in `~/.config/liveworkspace/credentials.json` at mode 0600, with
  a one-line notice. The file keeps each profile's account, role and expiry either way.
- `auth status` prints the host, account, token name, its role and expiry, never the secret, and warns inside
  14 days of expiry. `auth logout` revokes the token and forgets it.
- A host without sign-in has no tokens, so the CLI cannot act there and says so in one line, as the MCP is absent
  there ([Public API and API tokens](public-api-and-tokens.md) §3.7). The CLI never acts as a guest.
- A stored credential the api refuses mid-command (a newer `auth login` revoked it while a long command such as
  `watch` ran) is read again from the store, and the refused request is retried once with the new token.
  A token from the environment is never re-read.
- `LIVEWORKSPACE_TOKEN` or `LIVEPLANNER_TOKEN` goes to whichever host is active; set `LIVEPLANNER_HOST` beside it for another host.

## Profiles and hosts

- `~/.config/liveworkspace/config.toml`, shared by every app, names profiles; a profile names this app's host as
  `liveplanner = "…"`, else `host`. `--host`, `--profile`, `LIVEPLANNER_HOST`, `LIVEWORKSPACE_PROFILE` and `LIVEPLANNER_PROFILE` choose
  one ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#hosts-and-profiles)). The default is `https://www.liveplanner.app`.
- The CLI learns a host from `GET /api/capabilities`: the api base, whether sign-in and the OAuth server (the one MCP) exist, the
  project format and the oldest CLI version it accepts (`cli.minVersion`). Below that version the CLI refuses
  writes and names the version to install. Against a host storing a newer project format than it reads, the CLI
  refuses the commands that work on local files (`pull`, `push`, `export`, `tab diff`) the same way.
- A profile for another host (staging, local development) never contacts liveplanner.app.

## Local files

- `pull <project>` writes `<slug>.liveplanner.json`: the project, its tabs and each tab's revision. `--svg` adds a
  picture per tab. A pull never drops edits not yet pushed: when the file there changed since its pull, it is
  refused, naming `push`, and kept; `--force` drops those edits and pulls anyway.
- `push <file>` sends each changed tab as a changeset based on the pulled revision. A tab changed on the server
  since is refused as a conflict, naming it; the person pulls again. Nothing is overwritten blindly. Only elements
  are pushed: a changed tab name, theme or background, and a tab gone from the file, are named as not pushed, and
  nothing on the server is deleted.
- `export --all` writes every project, read-only, for backups and docs.
- A developer tool frames the editor through `workbench open`
  ([Workbench embeds](../013-workspace/workbench-embeds.md)).

## Previews

`tab render` draws with the shared SVG renderer (`renderElementsToSvg`) and rasterise PNGs with
`@liveworkspace/render-png`, the MCP's resvg and embedded Inter. A stored tab is drawn from the api's
`render.svg`, so the CLI and the MCP draw alike.

## One catalogue for the CLI and the MCP

Every command and every MCP tool is a projection of one **verb** in `@liveplanner/agent-verbs`: its id
(`tab.view`, `element.set`), input and output schemas, a factual description, its behaviour (read, write,
destructive) and a handler calling the api through `@liveworkspace/api-client`. The MCP keeps its tool names and
schemas: each tool is its own verb, a command whose shape differs is another, and the two share handlers. A parity
test fails when a verb is exposed by neither, or a tool's schema drifts from its verb.

## Distribution

- Ships in the npm package `liveworkspace` (`liveworkspace/apps/cli`), which installs `liveplanner` beside `liveworkspace`
  and the other apps' commands: bundled ESM files plus the resvg wasm and fonts, Node 22 or later, installed with
  `npm install -g liveworkspace` or run with `npx -p liveworkspace liveplanner …` (or `npx liveworkspace plan …`).
  `apps/cli` here is a library the package builds in ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md)).
- Versioned and published with the package: Deploy Production publishes it when the build changed
  ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#publishing), [docs/ci.md](../../../../docs/ci.md)).
- Standalone binaries and a Homebrew tap may follow; a `curl | sh` installer is never offered.

### Update check

Once a day at most, in the background, the CLI asks npm for the newest `liveworkspace`, and after a later command succeeds it
says so in one line on stderr, at most once a day: `liveworkspace 0.5.0 is out (you have 0.4.0). Update: npm i -g liveworkspace`. Never in CI, when stderr is not a terminal, or with `LIVEWORKSPACE_NO_UPDATE_CHECK=1` or `LIVEPLANNER_NO_UPDATE_CHECK=1`; it never slows
or fails a command, and when it last asked is kept in the shared config folder
(`~/.config/liveworkspace/update.json`).

## Telemetry

- Category `Cli`, action `Used`, type the verb (`TabView`), sent after a command succeeds, never for help, mirroring
  `Mcp·Used` ([Telemetry](../017-telemetry/telemetry.md)). Api failures report as `Error·Api` with the verb, 4xx
  never.
- Sent to the active profile's api only. Off with `LIVEWORKSPACE_TELEMETRY=0`, `LIVEPLANNER_TELEMETRY=0`, `DO_NOT_TRACK=1` or
  `telemetry off` (which sends its own `UI·Toggled·TelemetryOff` first, and keeps the setting in the shared
  `config.toml`, so it holds for every app). The first run says on stderr what is counted.
- No device id, arguments, project ids or host names.
- A sign-in through the CLI is counted by liveworkspace's sign-in pages; this app sends no `Token·Created`.

## Limits

| Constant                   | Value | Why                                                                                      |
| -------------------------- | ----- | ---------------------------------------------------------------------------------------- |
| `HELP_TOP_MAX_TOKENS`      | 520   | Top-level help measured at 380; room to grow, not to sprawl (raised from 500 for `form`) |
| `HELP_RESOURCE_MAX_TOKENS` | 250   | A resource's verbs, a line each                                                          |
| `HELP_VERB_MAX_TOKENS`     | 400   | Usage, flags, two examples                                                               |
