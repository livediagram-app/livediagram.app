# Specs

Follow the references below only as needed; never upfront.

This folder is the **source of truth** for what the liveworkspace platform is and how it works, as the products'
`docs/specs/` are for each product. Before changing anything under `liveworkspace/`, or a service's contract in the
root `packages/`, check here. After every platform decision, update or add a spec.

Specs live in numbered category folders: `001` (scope) and `002` (architecture) first, then one folder per service.
The specs themselves are unnumbered and named by subject. Each category's `blueprints/` folder holds the
implementation detail derived from its specs: files, routes, tables, bindings, constants with their values, crons,
limits and tests.

Paths in these specs are relative to `liveworkspace/` (`apps/accounts/…`), except those that start with `packages/`
(the root `packages/`), a product folder (`livediagram/…`) or `docs/` (the root `docs/`).

## Categories

- ./001-platform-scope/README.md - when you need the why: what the platform is, what it owns and what each app keeps, and the keys its Workers share (generated, topped up on deploy, rotated by an action)
- ./002-architecture/README.md - when touching how the services fit together: one origin, routes, environments, deploys, local ports, wiring an app to the platform
- ./003-accounts/README.md - when working on sign-in, sessions, guests, teams, API tokens, OAuth and the device grant, settings, profiles or email
- ./004-index/README.md - when working on the One Explorer's index: items, folders, sharing, grants, the Inbox, the event log and History, the Trash, default folders, guest merges
- ./005-drive/README.md - when working on the Google Drive mirror
- ./006-media/README.md - when working on uploaded images, previews, live images or share cards
- ./007-community/README.md - when working on Community listings
- ./008-telemetry/README.md - when working on anonymous events, the telemetry Worker or the telemetry dashboard
- ./009-status/README.md - when working on the hourly status checks, their history or the status page
- ./010-site/README.md - when working on liveworkspace.app's pages: the front door, the Explorer page, the Settings panel, the sign-in pages, the site switcher
- ./011-workbench/README.md - when working on workbench pairings, tickets and sessions, or the Tab Style dialog every editor shares
- ./012-migrate/README.md - when working on the move from the historical livediagram.app, or on what is left of Clerk
- ./013-export/README.md - when working on an export every product shares: the PDF writer (`@liveworkspace/vector-export`), and the Word and PowerPoint readers and writers two products share (`@liveworkspace/office-files`)
- ./014-snapshots/README.md - when working on Snapshots in any app: manual save points of a whole item, the latest five, Revert, `@liveworkspace/snapshots`
- ./015-suggestions/README.md - retired: suggest mode (canvas suggestions, Suggest Only), removed from every product
- ./016-notifications/README.md - when working on toasts in any editor, the Explorer or Settings, the footer's bell and the notification list
- ./017-help/README.md - when working on the one help centre every app shares: liveworkspace.app/help and each app's /help, the app switch and where it moves you, articles for several apps and their app notes, search, canonicals and old paths
- ./018-automations/README.md - when working on Automations in any app: rules, the shared triggers and steps, where rules live and run, Connections (what Webhooks became), the engine and builder packages
- ./019-subscription/README.md - when working on Pro: the flag, the tiers and their limits, the subscription Worker, meters, prices, billing and what people see of it
- ./020-ask/README.md - when working on Ask AI in any app but liveknowledge: the tool in the footer's Tools, what is sent, which AI answers and how the person switches, Sources, built-in AI's allowance, `@liveworkspace/ask`
- ./021-mcp/README.md - when working on the one liveworkspace MCP server: one connection to every app's tools, the core verbs, tool names, per-app consent, the tool-pick eval
- ./022-interface-design/README.md - when adding, renaming or moving an action every app shares (share, rename, duplicate, Trash, restore, export, search, recent, copy link): the parity matrix, its rule and the shared Keyboard section; Undo, not confirm, for what can be taken back, and every confirm sorted; the microphone on every AI prompt field
- ./023-cli/README.md - when working on the one CLI: the `liveworkspace` npm package every app's commands ship in, its commands, shared sign-in, config, updates and publishing
- ./024-chat-apps/README.md - when working on a Slack app or a Teams bot of any app: request checks, replay, escaping, account links, private answers, tokens, `@liveworkspace/chat`

## Workflow

- A new feature, scope decision or constraint goes into a spec **before** code, then into its blueprint, then the code.
- Reference specs by filename in PRs and discussions.
- If a spec and the code disagree, that's a bug: usually the spec is right; if not, fix the spec first.
- Keep specs terse but unambiguous, in the present tense, describing the design as it is. Git keeps the history.
