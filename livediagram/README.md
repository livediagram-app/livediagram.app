# livediagram

A collaborative diagram editor that works without signing in. Open a link, draw, share. Real-time presence, cursors, comments, undo and redo. The canvas never sits behind an auth wall, so the friction to start is "open the link, start drawing."

**Live at [livediagram.app](https://livediagram.app).** MIT-licensed.

```
apps/        marketing site + editor + community + api + mcp server + router + cli
packages/    this product's document model, wire-format types, UI, template catalogue + template previews, help-article registry, agent verbs, the edit-operations engine, document views, the diagram lint, the board import landing and Excalidraw reader, the draw.io importer, sticky-note photo detection and its model, telemetry client and licence tables (the api client, icons, configs and the rest are the monorepo's shared @liveworkspace/* packages)
scripts/     repo-wide dev tooling (shared Next.js dev launcher)
docs/        guides, product specs (docs/specs, read these before adding features) and instructions
marketing/   off-site copy + media for listings and promotion (see docs/specs/019-marketing/marketing-assets.md)
```

## Start here

| If you want to...                                     | Read                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| Understand what livediagram does and where it's going | [docs/README.md](docs/README.md)                                               |
| Run it on your machine                                | [docs/development/local-development.md](docs/development/local-development.md) |
| See the repo's shape (apps, packages, deploy)         | [docs/development/architecture.md](docs/development/architecture.md)           |
| Propose a change                                      | [docs/development/contributing.md](docs/development/contributing.md)           |
| Read the spec for a specific behaviour                | [docs/specs/README.md](docs/specs/README.md)                                   |

## The 30-second tour

- **Marketing** at `/` is the pitch and feature tour.
- **Editor** is the canvas, served at clean routes (`/new`, `/document/<id>`, `/explorer/...`; no `/live` prefix). Guests get a per-browser identity and full persistence; signed-in users get the same plus cross-device sync. `/explorer` opens on **Home** ([Explorer Home](docs/specs/013-workspace/explorer-home.md)); the **Inbox** beneath it lists what is still outstanding for you (open actions assigned to or by you, comment threads you are in) across every document ([Inbox](docs/specs/013-workspace/inbox.md)). Signed-in users can keep a copy of their work in their own Google Drive, with liveworkspace's [Google Drive sync](../liveworkspace/docs/specs/005-drive/drive.md).
- **API** at `/api/*` is a Cloudflare Worker (REST + WebSocket realtime room per document, each document's content in its own Durable Object; liveworkspace's index files documents and decides who may open them).
- **Telemetry** is anonymous usage events sent to liveworkspace's telemetry service, published on its public dashboard (`/telemetry` redirects there; off in OSS forks by default).
- **Help** at `/help` is livediagram's scope of liveworkspace's one help centre (`liveworkspace/apps/help`), which the router forwards to.
- **Community** at `/community` is the public gallery of shared documents: browse, like and copy what people publish ([Community](docs/specs/025-community/community.md)).
- **MCP** (`apps/mcp`) is a package of the document tools, not a Worker: people connect AI clients (Claude and other MCP hosts) through liveworkspace's one MCP at `mcp.liveworkspace.app`, which runs it in process. Its old own address is a domain on that Worker that carries only connections made before.
- **Router** stitches the web apps (marketing, editor, community, api) and liveworkspace's help centre under one hostname.
- **CLI** (`apps/cli`) is `livediagram`, the command line agents and scripts read, lint and change documents with, one of the commands of the npm package `liveworkspace` ([One CLI](../liveworkspace/docs/specs/023-cli/cli.md)). It also links a repository to its diagrams and opens a document inside a developer tool ([CLI](docs/specs/015-api/cli.md), [Repositories](docs/specs/027-repositories/README.md), [Workbench embeds](docs/specs/013-workspace/workbench-embeds.md)).

The whole stack runs on Cloudflare Workers (Static Assets for the Next.js apps). There's no Node-hosted backend, no SSR, no Next.js API routes.

## The rules that keep the repo honest

- **Specs first**: every product decision lives in [`docs/specs/`](docs/specs/). Write or update the spec before the code. See [docs/development/contributing.md](docs/development/contributing.md).
- **Static-only frontends**: Next.js `output: 'export'`. Server logic goes in the api worker, never in Next.js.
- **Reuse over duplication**: shared code lives in [`packages/`](packages/), never copied across apps.
- **No secrets in source**: the repo is public. Env vars, Worker secrets (`corepack pnpm keys install`), GitHub Actions secrets only. See [`docs/specs/002-project-scope/secrets-policy.md`](docs/specs/002-project-scope/secrets-policy.md).

## Security

Found a vulnerability? Please report it privately through [GitHub's advisory form](https://github.com/livediagram-app/livediagram.app/security/advisories/new), never in a public issue. See [`SECURITY.md`](SECURITY.md) and the [full policy](https://www.livediagram.app/help/policies/report-a-vulnerability/).

## License

[MIT](LICENSE). A free hosted version runs at [livediagram.app](https://livediagram.app); **every feature works on the free plan**, and Pro, where it is on, raises a few limits ([`docs/specs/002-project-scope/open-source-and-business-model.md`](docs/specs/002-project-scope/open-source-and-business-model.md)). Its SaaS integrations are all optional (the liveworkspace accounts Worker for sign-in, Cloudflare Email Service for transactional email, gated on its `send_email` binding, and a vision model for reading sticky-note photos, Google AI Studio or any OpenAI-compatible endpoint, gated on its key), and the editor runs fully without any of them: without a key, the photo import reads notes with a model in the browser.

Icon artwork includes Lucide (ISC) and Feather (MIT); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Every third-party work the deployed apps ship is credited, with its licence and notices, on the generated [/licences](https://livediagram.app/licences) page ([Third-party licences](docs/specs/002-project-scope/third-party-licences.md)).
