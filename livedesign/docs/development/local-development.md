# Local development

How to run livedesign on your machine.

## Requirements

- **Node** `>= 22` (Wrangler 4 requires it).
- **pnpm** `>= 9` (the lockfile and workspaces depend on it).

Cloudflare is not required for local development. The api worker runs locally via Wrangler, which keeps each Durable Object's SQLite in local storage, so there is no database to set up; the Next.js apps run via Next's dev server.

## Clone and install

livedesign lives in the liveworkspace monorepo, in its `livedesign/` folder. There is one pnpm workspace and one lockfile, at the monorepo root, and pnpm comes through corepack:

```sh
git clone https://github.com/www-liveworkspace-app/monorepo.git liveworkspace
cd liveworkspace
corepack pnpm install
```

This installs every workspace at once, including TypeScript 7 ([Contributing](contributing.md#typescript)). The `pnpm` commands below run from the `livedesign/` folder (its `package.json` scopes each one to `@livedesign/*`); from the monorepo root, `corepack pnpm dev:design` starts the same servers.

## Run everything

```sh
pnpm dev
```

Turbo spins up all seven dev servers in parallel (the CLI has no dev server):

| App                       | Dev URL                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/router`             | `http://localhost:3400`: **everything on one port**, stitched like production                                                                                           |
| `apps/marketing`          | `http://localhost:3401`                                                                                                                                                 |
| `apps/live`               | `http://localhost:3402` (clean routes: /new, /explorer, ...)                                                                                                            |
| `liveworkspace/apps/help` | `http://127.0.0.1:3020/help`, the one help centre (`HELP_SCOPE=livedesign corepack pnpm --filter @liveworkspace/help dev`)                                              |
| `apps/community`          | `http://localhost:3405/community`                                                                                                                                       |
| `apps/api`                | `http://localhost:8989/api`                                                                                                                                             |
| `liveworkspace/apps/mcp`  | `http://localhost:3013` (the one MCP, serving every app; `/livedesign/mcp` serves this app's package as it is, for evals; [MCP server](../specs/015-api/mcp-server.md)) |

The `router` dev server (`wrangler dev --env local`, port 3400) gives you the production URL shape locally: `/` is marketing, `/new` and `/design/*` are the editor, plus `/help` and `/api` (`/telemetry` redirects to liveworkspace's dashboard), with no per-app port to remember. It has no service bindings in dev; the `[env.local]` environment in `apps/router/wrangler.toml` points it at the localhost origins above and it proxies plain HTTP (see [Router app](../specs/016-platform/router-app.md)).

**Use port 3400 unless you have a reason not to.** Each app's own port still serves its pages, but only the router puts the API on the same origin. The frontends call `NEXT_PUBLIC_API_BASE`, defaulting to the relative `/api`: correct in production and behind the router, and a dead end on an app's own port, where nothing serves `/api` (these are static exports; there are no Next API routes, see [Architecture](architecture.md)). So the editor on `http://localhost:3402` cannot reach the api worker until you tell it where the worker is:

```sh
# apps/live/.env.local  (gitignored; see apps/live/.env.example)
NEXT_PUBLIC_API_BASE=http://localhost:8989/api
```

A remote api works too, and there are two of them: `https://staging.livedesign.app/api`
reaches [staging](../specs/016-platform/staging-environment.md), which has its own data and is
the one to reach for; the production api reads and writes real people's designs.

Without it the editor loads, the canvas works, and the first save fails with **“Couldn’t create the design”**, which reads like a broken api worker rather than a missing variable, so it is worth setting up front. `liveworkspace/apps/help` reads the same variable. Telemetry is liveworkspace's (liveworkspace/docs/specs/008-telemetry/telemetry.md): to see local events, run its service (`wrangler dev` in liveworkspace/apps/telemetry, port 8790) and point the frontends at it with `NEXT_PUBLIC_TELEMETRY_URL=http://localhost:8790/api/telemetry`, and the api with `TELEMETRY_URL` and `TELEMETRY_KEY` in its `.dev.vars` (the one MCP, `liveworkspace/apps/mcp`, takes `LIVEDESIGN_TELEMETRY_KEY` in its own). Its dashboard is liveworkspace.app's site (`corepack pnpm dev:site` from the monorepo root, on port 3000); the router's `/telemetry` redirects there with `?app=livedesign.app`.

The editor works in pure-guest mode without any auth setup: `pnpm dev` and open `http://localhost:3400/new`. Designs persist in the api worker's Durable Objects, which Wrangler keeps in local storage from the first start. (On `http://localhost:3402/new` instead, set `NEXT_PUBLIC_API_BASE` first; see the note above.)

## Scoping commands to one workspace

```sh
pnpm --filter @livedesign/live dev
pnpm --filter @livedesign/api test
pnpm --filter @livedesign/marketing build
```

Workspace names follow the pattern `@livedesign/<app-or-package-folder-name>`.

## Useful scripts

Run from the repo root:

| Command                                                      | What it does                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install`                                               | Install all workspace deps.                                                                                                                                                                                                                                                                                                                                                           |
| `pnpm dev`                                                   | Start all dev servers in parallel (`turbo run dev`).                                                                                                                                                                                                                                                                                                                                  |
| `pnpm build`                                                 | Production build across the repo (`turbo run build`).                                                                                                                                                                                                                                                                                                                                 |
| `pnpm lint`                                                  | oxlint across the repo (`turbo run lint`).                                                                                                                                                                                                                                                                                                                                            |
| `pnpm typecheck`                                             | `tsc --noEmit` across every workspace (`turbo run typecheck`).                                                                                                                                                                                                                                                                                                                        |
| `pnpm test`                                                  | Vitest across every workspace that has tests (`turbo run test`).                                                                                                                                                                                                                                                                                                                      |
| `pnpm --filter @livedesign/live perf:canvas`                 | The canvas performance probe ([Canvas performance](../specs/008-canvas/canvas-performance.md)): builds the 1,000-element reference board, traces every gesture at 4x CPU and writes the budget table to `apps/live/test-results/perf/`. Needs a fresh `next build`; set `E2E_LIVE_PORT` / `E2E_API_PORT` / `E2E_BASE_URL` to run beside a `pnpm dev`. Reports, never fails on a miss. |
| `pnpm --filter @livedesign/live test:e2e`                    | Playwright end-to-end suite ([End-to-end tests](../specs/003-system-architecture/e2e-smoke.md)); reuses a running `pnpm dev` or boots its own stack. Set `E2E_WEBKIT=1` (after `npx playwright install webkit`) to also run the image import spec in WebKit.                                                                                                                          |
| `pnpm --filter @livedesign/live test:e2e:signed-in`          | The signed-in specs (`apps/live/e2e/signed-in/`) against `.next/out-signed-in/`; run `pnpm --filter @livedesign/live build:signed-in` first. Boots its own stack on `:3415` / `:8415` / `:3416`.                                                                                                                                                                                      |
| `corepack pnpm --filter @liveworkspace/cli build`            | Bundle the one CLI, every app's commands, into `../liveworkspace/apps/cli/dist` (`livedesign.mjs` among them; see [Running the CLI from source](#running-the-cli-from-source-optional)).                                                                                                                                                                                              |
| `pnpm format`                                                | Prettier write across the repo.                                                                                                                                                                                                                                                                                                                                                       |
| `pnpm format:check`                                          | Prettier check (this is what CI runs).                                                                                                                                                                                                                                                                                                                                                |
| `pnpm staging:check`                                         | Dry-run the `[env.staging]` wrangler configs and print the resolved bindings (CI runs it).                                                                                                                                                                                                                                                                                            |
| `pnpm licences`                                              | Regenerate the `/licences` page data (`apps/marketing/generated/`, `public/licences/`) from what every app bundles ([Third-party licences](../specs/002-project-scope/third-party-licences.md)); the marketing build runs it itself.                                                                                                                                                  |
| `pnpm icons:vendor`                                          | Regenerate the vendored Lucide glyphs from `../packages/icons/lucide-manifest.json` ([Iconography](../specs/004-interface-design/iconography.md)).                                                                                                                                                                                                                                    |
| `pnpm icons:brand`                                           | Regenerate the brand mark assets from the editor's Brand component (`@livedesign/live icons:brand`).                                                                                                                                                                                                                                                                                  |
| `pnpm icons:sheet`                                           | Render every editor icon at 1x and 4x into HTML + PNG contact sheets (`$ICON_SHEET_DIR`, default `/tmp/icon-sheet`) for review.                                                                                                                                                                                                                                                       |
| `pnpm bench:stroke-points`                                   | Measure packed stroke points against the plain `{ nx, ny }` shape on a synthesised board: tab bytes, allocations, parse and draw time, accuracy ([Stroke points](../specs/006-design/stroke-points.md)).                                                                                                                                                                              |
| `pnpm --filter @livedesign/design stroke-points <file.json>` | Print a stored tab or design file with every freehand's `packedPoints` expanded into readable `{ nx, ny, p }` points (`-` reads stdin).                                                                                                                                                                                                                                               |

Turbo caches results, so re-running with no changes is a no-op.

## Enabling sign-in locally (optional)

The editor works without sign-in. To exercise the signed-in code paths, run liveworkspace beside it:

1. Start liveworkspace (first-time setup is in `liveworkspace/README.md`, "Local development"): `pnpm dev:workspace` from the repo root runs the site, with the sign-in pages, on `http://localhost:3000`, and the accounts and telemetry Workers behind it, as liveworkspace.app has them. Locally the accounts Worker prints each sign-in code in its own output instead of emailing it.
2. Start the app (`corepack pnpm dev:design`) and open it through the router (`http://localhost:3400`), so the sign-in cookies and the callback share one origin. Nothing to register: the accounts Worker's `dev` script writes livedesign's fixed local OAuth client (`local-livedesign`) into its local database, and the api's `dev` script makes `apps/api/.dev.vars` from `apps/api/.dev.vars.example` (that client, `AUTH_ORIGIN=http://localhost:3400` and the local index) when there is none, once the checkout's accounts Worker has its own `.dev.vars` (liveworkspace/docs/specs/003-accounts/sign-in.md "Local clients"). Started before `dev:workspace`, the app runs without sign-in; restart it after. An existing `.dev.vars` is never changed: to use a client registered by hand (`liveworkspace/apps/accounts/scripts/register-client.ts`), put its id and secret there.

With these set, `/sign-in` hands off to the accounts site and comes back signed in. The api worker verifies the access token and derives the owner id from its `sub` claim; a guest gets a liveworkspace guest token from the same accounts site and is verified the same way.

Without these set: the api worker verifies no Bearer, so every caller is a link visitor (the page uses a stand-in guest id for each load), and the live frontend mounts no session bridge, so it renders the editor without any auth UI. This is the default when they are unset. Preferences, names and colours are then kept in the browser only, since livedesign keeps none of its own ([User preferences](../specs/007-editor/user-preferences.md)). See [Auth + guest access](../specs/014-identity/auth-and-guest-access.md) for the full hybrid model.

## Running the CLI from source (optional)

The [CLI](../specs/015-api/cli.md) acts only with an API token, so it needs a host with sign-in: enable sign-in as
above, sign in, and create a token on your local liveworkspace site (Settings › API Tokens links there). Then build the bundle (the one
`liveworkspace` package, [One CLI](../../../liveworkspace/docs/specs/023-cli/cli.md)) and point it at the local api:

```bash
corepack pnpm --filter @liveworkspace/cli build
export LIVEDESIGN_HOST=http://localhost:8989 LIVEDESIGN_TOKEN=lwt_...
node ../liveworkspace/apps/cli/dist/livedesign.mjs design ls
```

`LIVEWORKSPACE_DEBUG=1` (or `LIVEDESIGN_DEBUG=1`) prints each decision and request as a `[cli]` line on stderr. The
CLI keeps its files under `$XDG_CONFIG_HOME/liveworkspace`, shared by every app, and
`$XDG_CACHE_HOME/liveworkspace/livedesign` (`~/.config` and `~/.cache` by default); point both at a scratch directory to keep a test run apart from your own sign-in.

## Running tests

```sh
pnpm test                                # everything
pnpm --filter @livedesign/api test      # one workspace
pnpm --filter @livedesign/live exec vitest   # watch mode while developing
```

Tests live alongside the code they cover, as `*.test.ts` / `*.test.tsx` files. The test runner is [Vitest](https://vitest.dev) with the shared config from `@liveworkspace/vitest-config`. See [Testing](../specs/003-system-architecture/testing.md) for the testing contract.

Workbench embeds have an opt-in end-to-end run ([Workbench embeds](../specs/013-workspace/workbench-embeds.md)): `pnpm --filter @livedesign/live test:e2e:workbench`. It rebuilds `apps/live/out` with the test-only session bridge (`NEXT_PUBLIC_E2E_AUTH=1`), then boots the e2e stack with `E2E_WORKBENCH=1` on its own ports (live 3421, api 8421, marketing 3422, index 8422; `apps/live/playwright.config.ts`): the stack acts as the accounts Worker (as under `E2E_ACCOUNTS_STUB`, minting access tokens on `/e2e/token`) and gives the api worker `APP_BASE_URL=http://localhost:3421`, so its workbench and pairing URLs point at the live server. The spec serves a fake workbench (`apps/live/e2e/fixtures/fake-workbench.html`) from `127.0.0.1` on a free port, pairs it on the pairing page, and frames `/embed/workbench` in it; `workbench-workspace.spec.ts` pairs it again for the whole workspace and frames `/embed/workbench/explorer`, whose places (`/embed/workbench/explorer/**`, `/embed/workbench/design/**`) the stack serves from that one page, as the live worker does. Pairing, tickets and sessions are liveworkspace's accounts Worker's ([liveworkspace/docs/specs/011-workbench/workbench.md](../../../liveworkspace/docs/specs/011-workbench/workbench.md)), so the run also needs that Worker and liveworkspace.app's pairing page beside the stack.

## Serving the editor a second time

The e2e stack (`scripts/e2e-stack.mjs`) can serve the built editor a second
time, beside a running stack:

```bash
E2E_LIVE_PORT=3402 E2E_API_PORT=8887 E2E_LIVE_ONLY=1 node scripts/e2e-stack.mjs
```

`E2E_LIVE_ONLY=1` serves the static editor only, proxying to the api already
on `E2E_API_PORT`.

`E2E_LIVE_OUT=<dir>` serves another export of the live app (the signed-in specs use
`.next/out-signed-in`), and `E2E_ACCOUNTS_STUB=1` makes the stack stand in for the accounts Worker:
the api verifies access tokens the stack mints on `/e2e/token?sub=user_…` ([End-to-end tests](../specs/003-system-architecture/e2e-smoke.md)).

## Four gotchas

- **All three Next.js dev servers (`marketing`, `live`, `help`) run through `../packages/next-config/scripts/next-dev.mjs`.** It refuses a port another process already listens on: it prints the holder's PID, command and folder and exits, leaving that process running, since it may be another session's (`--force` kills it and takes the port, for example `pnpm --filter <app> dev -- --force`). It also points dev at an isolated `.next-dev/` cache, so a `next build` running in the same checkout can't corrupt the dev server (the recurring "unstyled help page" / `Cannot find module './NNNN.js'` failures). The cache is kept between starts: Turbopack's file-system cache reuses the last session's compilation (a warm start serves its first page in about a second) and reconciles a route restructure by itself, and `turbopackGc` keeps it from growing stale ([Next.js](../specs/016-platform/nextjs.md) "The Turbopack cache"). A cache that goes wrong is a bug to fix, not something to wipe away. All three run on Turbopack, which is also what `next build` uses under Next 16, so dev compiles the same way the deployed bundle does. Every app's settings come from `@liveworkspace/next-config` (`liveworkspaceNextConfig`), so a change to them lands in all three at once.

  Turbopack's Rust MDX pipeline ignores remark/rehype plugins handed over as imported JS functions, so `liveworkspace/apps/help/next.config.ts` names `remark-gfm` as a string (`remarkPlugins: [['remark-gfm', {}]]`), which Turbopack resolves itself, and the help centre's pipe tables render. Keep that string form: importing the plugin fails the build under Turbopack with "does not have serializable options".

  Next 16 also writes `next-env.d.ts` into whichever app you run it from, gitignored on purpose: it names the active distDir inside itself, so dev and build would otherwise rewrite it over each other, and each app's tsconfig already picks up the Next types without it being tracked. Next can also generate an `AGENTS.md` + `CLAUDE.md` pair of agent instructions; the shared config turns that off (`agentRules: false`), because the repo's agent instructions are written by hand in the root `AGENTS.md`.

  The webpack escape hatch: `pnpm --filter @livedesign/live dev:webpack` boots the editor on webpack, and `../packages/next-config/scripts/next-dev.mjs` honours `--webpack` from any app. It exists for the case where Turbopack doesn't support something the app needs, and it is a diagnostic rather than a default: webpack's HMR desynchronises here and serves `__webpack_modules__[moduleId] is not a function` until `.next` is wiped. If you find yourself needing the hatch, that is worth a spec note rather than a habit. The editor on webpack also runs without the React Compiler, whose native Rust port is Turbopack-only ([React state and effects](../specs/003-system-architecture/react-state-and-effects.md)), so a render bug seen only on one bundler may be the compiler.

- **`/licences` needs its generated data.** `pnpm dev` does not run the generator (it takes about 20 seconds), so the marketing dev server fails that one page with `LicencesManifestMissing` until you run `pnpm licences` once. Don't run `pnpm licences` while a `next build` of the editor or help centre is running: Next's analyzer shares an app's Turbopack build cache (`.next/cache`), and two processes on it corrupt it. `pnpm build` orders them for you.

- **The api worker's local Durable Object storage lives at `apps/api/.wrangler/state/v3/do/`.** Delete the folder to start over with empty design rooms and workbenches (the designs filed in your local liveworkspace index stay listed there).

- **Open the editor on `localhost`, not on the machine's LAN address.** Over plain `http` from any other address (`http://192.168.x.x:3402`, `http://<machine-name>:3402`) the browser is not in a secure context, withholds `crypto.randomUUID`, and the editor fails to load with "This page couldn't load": the editor and its packages call `crypto.randomUUID` directly ([Secure context](../specs/016-platform/secure-context.md)). Testing from a phone or a second laptop needs https (a tunnel, or a dev certificate).
