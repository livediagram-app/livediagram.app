# CI

The monorepo's checks live in the root `.github/`. GitHub reads workflows only from there, so the
products have no `.github/` folders of their own. Each product's own spec describes what its suites check (`docs/specs/016-platform/deployment.md` "CI" in each product).

## Only what changed

A run checks, tests and builds only what a change reaches. `.github/scripts/ci-plan.mjs` asks
Turborepo (`turbo ls --affected`) which workspaces the change touched, plus every workspace that
depends on one of them: a change to `packages/ui` reaches every product's editor, and a lockfile
change reaches the workspaces whose dependencies moved. The Plan jobs check out the whole history
without old file contents (`filter: blob:none`): the diff needs commits and trees only, and fetching
every blob of every branch took a minute a run and outran the jobs' 5-minute limit when GitHub was slow.
Every job's `pnpm install` (the `setup` and `e2e-setup` actions) gets 3 minutes and one retry, since a
stalled package download has no timeout of its own.
`ci-plan.mjs` then groups the workspaces by product:

| Group         | Folders                       | Editor (sharded)        |
| ------------- | ----------------------------- | ----------------------- |
| livediagram   | `livediagram/`                | `@livediagram/editor`   |
| liveplanner   | `liveplanner/`                | `@liveplanner/editor`   |
| livedesign    | `livedesign/`                 | `@livedesign/live`      |
| livedocuments | `livedocuments/`              | `@livedocuments/editor` |
| livehuddle    | `livehuddle/`                 | `@livehuddle/editor`    |
| liveknowledge | `liveknowledge/`              | `@liveknowledge/editor` |
| platform      | `packages/`, `liveworkspace/` |                         |

A group the change never reached runs no jobs. A product forked in-tree before its launch can be **held**
(`held: true` on its group in `ci-plan.mjs`): its group then runs only when a change touches its folder itself or
everything runs, never because a shared package it uses changed (its E2E the same way), and none of its Workers
deploy. None is held today: livehuddle was held until its launch (Work Tracker #189) and liveknowledge until
2026-11-22, and both now run, test, run their E2E and deploy like any product. The base is the pull request's base, or for a push to
`main` the commit before it. Everything runs when there is no base to compare with, or when the
change touches something every workspace leans on without turbo seeing it as theirs: the parts of
`.github/` every CI job runs (below), the root `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.npmrc` or the
Prettier config and ignore file, or a product folder's own `package.json` or Prettier ignore file.

`.github/` is split by what a file can break (`ci-run-all.mjs`):

- **Everything**: what every CI job runs. `ci.yml`; the `setup`, `turbo-cache`, `turbo-cache-save` and
  `cancel-on-failure` actions; and the scripts the plan and the Checks and coverage jobs run
  (`ci-plan.mjs`, `ci-run-all.mjs`, `ci-readers.mjs`, `format-check.sh`, `cpu-budget-guard.mjs`,
  `cancel-on-failure.mjs`, `coverage-floors.*`, `lcov.mjs`). A mistake there can fail any job, and only
  running them all shows it does not.
- **Every product's E2E**: what only the e2e jobs run. `e2e.yml`, `e2e-product.yml`, the `e2e-setup`,
  `next-cache-restore` and `next-cache-save` actions and `next-build-cold-retry.sh`. Unit tests, lint
  and type check run only for what else the change reaches.
  E2E builds never reach production's Community: `e2e-product.yml` sets `NEXT_PUBLIC_COMMUNITY_API` to
  the same-origin `/api/community` (the stack's api answers 404, so a template picker shows no Community
  tiles), because an unset value means `www.liveworkspace.app` and every E2E run's Playwright Chromium
  would call it (`e2e-community-guard.test.mjs` holds this).
- **The platform's Checks job alone**: the rest of `.github/` (the repo guards and their baseline lists,
  the deploy, CodeQL, cache-prune and other workflows, the other scripts, `dependabot.yml`). Each script
  has its own tests, the CI script tests, and the guards run over the whole repository in that job, so
  where the change reaches no platform workspace, `@liveworkspace/vitest-config` stands in to run them.
  A workflow there runs on its own trigger, and `action-lint.yml` lints every one. Before 2026-11-23 any
  file under `.github/` ran everything: 60 of the 601 pull requests merged in the two weeks before.

### Suites that read other workspaces

Some suites read files outside their own workspace from disk: the site's telemetry checks scan every
product's apps and packages, the help centre's edition guards (`liveworkspace/apps/help/editions/<app>/tests`) read each whole product, the shared marketing guards
read every marketing app, livedesign's naming guard (`@livedesign/design`) reads all of `livedesign/`,
the apps that depend on it included, the Callout guard (`@liveworkspace/ui`) reads every app's and package's
`.tsx`, and `@liveworkspace/next-config`'s tree scans read every script and every Next app's config. Turbo's package graph can't see those reads, so before 2026-10-31 a
pull request touching only `liveplanner/` never ran the site's suite: it passed, and `main` went red at
the next change that did reach the site.

Each such suite declares what it reads as `$TURBO_ROOT$/…` inputs on its `<workspace>#test` and
`<workspace>#test:coverage` tasks in `turbo.json`. That one declaration does two jobs: turbo's cache
hashes those files, so it never replays a stale pass, and the planner (`.github/scripts/ci-readers.mjs`)
adds the suite to a run whose changed files fall in them. **A new test that reads outside its
workspace adds its inputs there**, or it will pass on its pull request and fail on `main`. The pre-push
hook reads the same declaration: it runs such a suite's scan tests when the push changes what it reads
("Before a push").

The Callout guard and the next-config scans had no such inputs until 2026-11-23. A pull request that added
a hand-tinted note box to `packages/workbench` merged green, because nothing it changed reached
`@liveworkspace/ui`, and the next three pull requests that did reach it failed on a line they never wrote;
three Dependabot runs failed the same way on a help centre config that had merged two days before.

Turbo's own cache (`.turbo/cache`) is kept between runs with GitHub's cache, saved on `main` only and
read by pull requests, so a workspace whose inputs haven't changed since `main`'s run replays its
result.

### Cache pruning

Every run on `main` saves its turbo and Next build caches under a key ending in its commit, and a
restore takes the newest of each family, so the older copies are never read again. They still count
against the repository's 10 GB of cache storage, and past it GitHub evicts the least recently used
caches of every family: on 2026-11-06 the repository held 10.65 GB, 6.04 GB of it superseded copies.
**Cache prune** (`cache-prune.yml`) runs `.github/scripts/cache-prune.mjs` whenever CI or E2E finishes
on `main`, and deletes every cache a newer one of the same family (key without its commit, on the same
ref) replaced. A key without a commit, such as setup-node's pnpm store, is never touched. It runs
`main`'s own script and checks out nothing else, so its `actions: write` never meets a pull request's
code.

## Runs on main

CI, E2E and CodeQL keep one run per branch. On a pull request, a newer push cancels the older run. On
`main`, a run that has started always finishes: a newer push waits behind it, and a still newer one
replaces the one waiting, so at most one run runs and one waits. A run started by hand is never
cancelled. So that the commits a replaced run skipped are still checked, a push to `main` plans against
the newest commit that workflow last passed on `main` (`.github/scripts/main-base.mjs`), not the commit
just before it, and with no such commit everything runs. A failure on `main` is therefore pinned on the
commits since the last green one. Until 2026-11-06 every commit on `main` ran to the end, and a burst of
merges kept jobs waiting a median 16 minutes for one of the free plan's 20 runners. For an hour after
that, a push to `main` cancelled the run in progress, and with merges landing faster than a run takes
no run on `main` finished, so staging never deployed; letting the running one finish ends that (each
product's `docs/specs/016-platform/deployment.md` "Runs on main cancel older ones").

## Fail fast

On a pull request, a commit that is already red stops spending runners. Over the 80 pull request
commits before 2026-11-06, 1,527 of their 9,248 CI and E2E runner minutes (17%) ran after one of
their jobs had already failed.

- **The step.** Every job of CI and E2E that checks out (Plan, Checks, Tests, the editor shards and
  Build in `ci.yml`; Plan in `e2e.yml`; each product's smoke build, smoke shards, sites audit and
  signed-in specs in `e2e-product.yml`) ends with **Cancel on failure**
  (`.github/actions/cancel-on-failure`), run only `if: failure() && github.event_name ==
'pull_request'`. It runs on the runner that just failed, so it starts at once; a job of its own
  would wait for everything it watched and then queue for a runner. It calls
  `.github/scripts/cancel-on-failure.mjs`, which lists the commit's unfinished pull request runs of
  `ci.yml` and `e2e.yml` (by the pull request's head commit) and cancels them. It never fails the job
  further, and on a fork's read-only token it logs and does nothing.
- **Never its own run.** Cancelling the run it is in would also stop that run's other jobs, but GitHub
  then records the failing job itself as `cancelled`, not `failure`: a probe on pull request #1356 (a
  job that failed a step and then cancelled its own run) came out `cancelled`, as did the run. That
  hides the red, so the step cancels only the other workflow: CI's failure cancels E2E, E2E's cancels
  CI. The failing workflow's other jobs run to the end, which also means each of them still reports
  its own failures.
- **The required checks stay red.** A cancelled run's **CI** or **E2E** gate still runs (`if:
always()`, seen in the probe) and fails on the `cancelled` jobs it needs, so a red pull request
  never looks mergeable.
- **Reruns.** `gh run rerun --failed` (and **Re-run failed jobs**) reruns a run's cancelled jobs as
  well as its failed ones (seen in the probe). A retry without a fix reruns the failed jobs of both
  workflows, the cancelled one included.
- **Only pull requests.** A push to `main`, a run by hand and the deploys always run to the end: the
  step's `if:`, the action's own `if:` and the script each check the event.
  `.github/scripts/cancel-on-failure.test.mjs` holds the step as the last of every such job, guarded
  to pull requests, with `actions: write` granted (the jobs' own `permissions`, and `e2e.yml`'s calls
  of `e2e-product.yml`, which can grant no more than its callers). Exempt: the **CI** and **E2E**
  gates, and the coverage report, whose failure never gates. A same-repository pull request's jobs
  already run code its author can push, and a fork's token stays read-only, so `actions: write` opens
  nothing new.
- **The trade-off.** A commit with two separate failures, one in each workflow, shows only the first
  until it runs again: in the sample 4 of 24 red commits had two, 3 of them from a breakage on `main`
  since fixed.

## Workflows

- **CI** (`ci.yml`), on every pull request and every push to `main`. Its Plan job also writes the
  [Drift report](#drift-report) between livediagram and livehuddle to the run's summary, as
  information. Per group:
  - **Checks:** lint and type check of the affected workspaces, and a format check (each product's
    own `format:check`; the platform's Prettier over `packages/`, `liveworkspace/`, `docs/`,
    `.github/` and the root files).
  - **Speed budgets:** a change may not add `performance.now()` to a test (see [Speed budgets](#speed-budgets)).
  - **Copies across products:** a change may not add a source file byte-identical in two or more products
    (see [Copies across products](#copies-across-products)).
  - **File size:** a change may not take a source file past 800 lines (see [File size](#file-size)).
  - **One path for markup:** a change may not add a raw HTML sink outside the shared markup module
    (see [One path for markup](#one-path-for-markup)).
  - **Tests:** every affected workspace's suite once. Those with `test:coverage` run that, so their
    per-file thresholds are enforced in CI; the rest run `test`. Coverage goes to Codecov, one flag
    per group, carried forward when a run doesn't reach that group (`codecov.yml`).
  - **Editor unit tests:** a product's editor, when reached, in three shards under coverage.
  - **Editor coverage floors:** after the shards, each reached editor's merged line and branch coverage
    against its floor, which only rises (see [Editor coverage floors](#editor-coverage-floors)).
  - **Build:** the affected workspaces' builds (and what they build on), the CLI's `npm pack --dry-run`
    when the CLI is reached, and the staging wrangler config check. An editor whose E2E runs is left
    out: E2E's smoke build runs the same `build` script, and no workspace builds on an editor. Until
    2026-11-23 both built it, and in 490 product Build jobs on pull requests (2026-11-22 to 23) none
    failed.
  - **Coverage report** (pull requests only): writes the coverage report into the pull request's
    description (below). Not part of the CI check.
  - **CI:** one job that fails when any of the above failed, and passes when nothing needed to run.
    It's the check to require on `main`.
- **E2E** (`e2e.yml`, calling `e2e-product.yml` per product), on every pull request and push to
  `main`, for each product whose editor a change reaches: one smoke build shared by the smoke shards (three for livediagram, whose smoke specs take about three minutes a shard; two for the others, whose shards take about a minute and a half on three) and the
  signed-in specs, in Playwright's container, with Turbopack's build cache restored from `main`.
  The **sites audit** (each product's `test:e2e:sites`) checks the help centre, the Community and the
  product's marketing site, never the editor, so it has a plan of its own (`sites` in `ci-plan.mjs`): it runs
  when turbo reaches the product's marketing, `@liveworkspace/help`, `@liveworkspace/site` or
  `@liveworkspace/e2e-kit`, or the change touches the editor's `e2e/` folder, its Playwright config or
  `scripts/e2e-stack/`. Until 2026-11-23 it ran with the editor's suites: on every editor change, where of its
  15 failures in 480 pull request jobs (2026-11-22 to 23) 14 were the Explorer's build, which the smoke
  build failed on the same commits, and never on a marketing or help change, the pages it audits. When the
  editor's suites run too, it waits for the smoke build and serves its exports (the editor's, and the
  Explorer's where the smoke specs open it) instead of building them again, about 73 s a job; on its own it
  builds both.
  **E2E** is its one result check.
- **Canvas performance** runs in no workflow: each product's probe runs by hand (`pnpm perf:canvas` in its
  editor), before and after a change that touches the canvas. Its nightly run, which opened an issue per product
  on a miss, went red every night without anyone acting on it, and was removed on 2026-11-19.
- **Cache prune** (`cache-prune.yml`): after CI or E2E on `main`, deletes the superseded caches (see
  [Cache pruning](#cache-pruning)).
- **Lucide re-vendor** (`lucide-revendor.yml`): on pull requests that change `packages/icons/package.json`.
  One job installs (with `--ignore-scripts`) and regenerates under a read-only token; a second, which installs
  nothing, applies only the two generated files and holds the write token in its last step alone.
- **Dependency updates** (`dependabot.yml`): Dependabot, weekly, for the npm tree (one lockfile for every
  product) and the actions. Minor and patch bumps come grouped, dev apart from production; each major
  comes on its own. It carries the products' own rules, such as livediagram's hold on the
  `@huggingface/transformers` major.

- **Deploys** (`deploy-staging.yml` and `deploy-production.yml`, both calling `deploy.yml`, which calls
  `deploy-group.yml` once per group of Workers): see [Deploys](#deploys).

- **Rotate service keys** (`rotate-service-keys.yml`): only by hand, with the environment as its input; its monthly
  schedule is written out in the file and off. See [Service keys](#service-keys).

- **CodeQL** (`codeql.yml`): one Analyze job scans the whole repository (Actions and
  JavaScript/TypeScript) but its test code, on every pull request, every push to `main` and weekly on Mondays, so newly
  released queries also run against an unchanged `main`. It is an advanced setup, so the repository's
  CodeQL default setup stays off, or GitHub rejects the upload. The `main` ruleset requires its results.
  The job may run for 60 minutes: since the livehuddle fork a full analysis takes 21 to over 30, and a run
  cancelled at its limit leaves the PR's required CodeQL result missing until it runs again.
  `.github/codeql/codeql-config.yml` leaves out the unit tests and e2e specs (37% of the code it read,
  measured 2026-11-06): they never ship, and their alerts don't block a merge. It keeps the default
  query suite, which GitHub's incremental pull request analysis needs; that analysis is behind a GitHub
  feature flag not yet on for this repository (the log says `overlay database mode: none`), and the
  action turns it on by itself once it is. GitHub's separate Code Quality scan (a second CodeQL run of
  11 to 21 minutes on every push) was turned off on 2026-11-06 to free runners: the `main` ruleset no
  longer requires it.

- **MCP Registry** (`mcp-registry.yml`): only by hand (`workflow_dispatch`), never on a push. It publishes
  `liveworkspace/server.json`, the one MCP's descriptor (the apps have no MCP of their own to list), to the official
  MCP Registry, signed in with the repository's GitHub OIDC token, which proves the `io.github.livediagram-app`
  namespace; no secret.

- **The CLI** (`liveworkspace` on npm, the workspace `@liveworkspace/cli`, liveworkspace/docs/specs/023-cli/cli.md): every app's commands ship in one npm
  package. CI builds and packs it (`npm pack --dry-run`, in the platform's Build) on every run that reaches it, and
  a change to any app's `apps/cli` reaches it through turbo's graph. Deploy Production publishes it: see
  [Deploys](#deploys).

## Speed budgets

A test that holds code to a speed budget measures CPU time, with `cpuMsOf` / `cpuMsOfAsync` and
`cpuBudgetMs` from `@liveworkspace/vitest-config/cpu-time`, never `performance.now()` (where a test times several
statements, `cpuNowMs()` is the same clock read in CPU time: `cpuNowMs() - start`). CI's runners
are shared two-core machines running several suites at once: a wall-clock budget counts the time a
test waits for a core and failed at random on `main`, where CPU time barely moves under contention and
still catches a real regression. A test that seeds a large fixture sets its own timeout (seeding isn't
what it measures) and times only the work under test.

A budget on work that takes a few milliseconds or less measures with **`cpuLeastMsOf`** (the least CPU time
of five runs, or of the `runs` passed in) in place of `cpuMsOf`, still against `cpuBudgetMs`.
`process.cpuUsage` counts the whole process, so one sample also holds a collection or a compile that lands on
it: livedocuments' readability pass, which settles under 1 ms, read 17 to 27 ms against its 20 ms while forty
other suites ran (2026-11-23). Interference only ever adds CPU time, so the least of a few runs is the work
itself, and a real regression (a pass that looks back, a rescan) is slow in every run. Keep `cpuMsOf` where
the work takes tens of milliseconds or more (one stray collection is small beside it and five runs would
cost five times the suite's time), and where a second run would not be the same work: a cache the first run
fills, state it consumes, or a cold first call that is the thing being held to the budget.

Coverage never judges a budget. Instrumentation runs the same work several times slower, and budgets read
under it were the commonest red on CI (15 of 25 failed runs in November 2026, each a miss of 1% to 50%). In a
coverage run `cpuBudgetMs` is unbounded: the test still runs and its lines still count. **`vitest-budgets`**
(from `@liveworkspace/vitest-config`) then reruns, without coverage, every test file that imports
`@liveworkspace/vitest-config/cpu-time`, where the budget holds. A file reruns whole, not only its budget
tests: a budget test run alone pays the warm-up its file's earlier tests absorb (livehuddle's pet-wander
budget read 1,342 ms against 200 that way, 2026-11-23). Each workspace's `test:coverage` runs
`vitest run --coverage && vitest-budgets`, and each editor shard runs its share after its coverage run
(`vitest-budgets --shard=n/3`). A budget used as a test timeout is a wall-clock limit, not a CPU budget, and
never goes through `cpuBudgetMs`.

A growth check holds work linear by comparing the CPU time of two input sizes a fixed multiple apart, not by a
budget: four times the input under eight times the CPU, where a quadratic scan reads sixteen. Its ceiling comes
from `cpuRatioCeiling(ratio)` in `@liveworkspace/vitest-config/cpu-time` (or, for a limit written on the smaller
time, `cpuGrowthLimitMs(ms, ratio, slackMs)`, which is `ms x ratio + slackMs`): the ratio as written in a plain
run and on CI alike, since a ratio already cancels a slower runner, and unbounded under coverage, as
`cpuBudgetMs` is. Instrumentation slows a large input's allocation and collection more than a small one's, so a
ratio read under coverage measures the collector, not the code: livehuddle's stored-arrow bounds read 8.68
against a ceiling of 8 on CI (2026-11-10) and 3 to 6.4 locally. The import puts the file in `vitest-budgets`'
plain rerun, where the ratio holds. Every growth check in the repository goes through one of the two.

A growth check also keeps its larger input small enough that garbage collection stays out of it: under about a
million characters, and a few thousand elements. Past that, V8's memory handling alone grows faster than the
input. The label-cap ReDoS checks in the four document packages compared 320,000 and 1.28 million characters,
read a median 6.9 for four times the text against a ceiling of 8, and failed `main` at 8.4 under coverage
(2026-11-09). At two and eight times their sweep's length they read 4.1 (worst 4.7 of 20 runs), and a
quadratic scan still reads 16.

What "small enough" means depends on V8's young generation, which a machine sizes by its memory: a CI runner's is
smaller than a developer's, so a check that reads 5 locally can read over 8 there. Each sample's allocations are
collected while it runs, and the larger input's live set makes each of its collections costlier, so the
collector's share grows faster than the input. To find the line, run the check with
`NODE_OPTIONS=--max-semi-space-size=1`, a harsher young generation than any runner's: the container order at 1,200
against 4,800 elements read 5.0 to 7.6 that way and 8.04 to 8.9 on CI, and at 600 against 2,400 reads 4.6 to 5.2;
cleanInline's emphasis passes at 5,000 against 20,000 runs read up to 7.3, and at 1,250 against 5,000 up to 6.1
(Work Tracker 1127). Longer samples do not help: the share is per collection, not per sample.

A growth check whose smaller input takes about a millisecond times several runs a sample, and times its two sizes
in turns after one warm-up run of each, the best sample of each kept: timed one size after the other, the smaller
pays the first compile and the larger whatever collection lands on it. livehuddle's lint growth (75 to 300 boxes
and arrows) read 0.66 to 7.06 against 8 that way, and 3.8 to 4.1 in turns; the container order (1,200 to 4,800
elements) read 1.3 to 8.3, and 4.3 to 5.9 in turns.

A budget on one timing (not a ratio) takes the fastest of several runs after an untimed one, for the same reason:
the first run pays the compile of the path it takes, and any single run can take a collection. The shared vote
overlay's zoom steps over 2,000 notes read 67 ms against a budget of 60 timed once under load, 20 on a quiet
machine, and 3.3 to 3.8 as the fastest of five warmed passes, while one part re-rendered per note per step reads 93.
The Settings merge of 40,000 rows read 57 to 139 ms timed once and 22 to 26 as the fastest of several. Its rows switch through one plain
function rather than a `vi.fn()` each: tens of thousands of mocks only swell the heap a full collection walks.

`cpuGrowthRatio(small, large, { ceiling })` in `@liveworkspace/vitest-config/cpu-time` does this for a check whose
two sizes each time one sample: a warm-up of each, then five samples of each in turns, the fastest of each kept,
and while the ratio reads at or over the ceiling, five more of each, up to three rounds. Interference only adds CPU
time, so a noisy round settles while a quadratic step reads sixteen in every round. The edit-operations checks go
through it: liveplanner's target-noting check, timed one size after the other, read 8.86 against 8 on CI
(2026-11-11), where in turns it reads 4.8 to 5.6 (40 runs) and a quadratic `includes` scan still reads 17.4.

The Checks job's **Speed budgets use CPU time** step (`.github/scripts/cpu-budget-guard.mjs`, also in
the pre-push hook) fails a change that adds `performance.now()` to a test file. No test outside `e2e/` holds one for a budget
any more (Work Tracker 217 moved the last ones); the few left, such as a fake frame's timestamp, say why in a
`wall-clock:` comment, as does a line that truly needs the wall clock.

## Lint disables and console.log

The shared lint config (`packages/oxlint-config`, each product's `docs/specs/003-system-architecture/linting.md`)
holds three hygiene lines in every workspace's `lint`, so the Checks job and the pre-push hook keep them without a
script of their own:

- **Every disable says why.** A directive names the rule it turns off and ends in a reason:
  `// oxlint-disable-next-line react/exhaustive-deps -- keyed on the rows, not the array`. The same goes for
  `oxlint-disable-line` and a block's `/* oxlint-disable rule -- reason */`. `liveworkspace/disable-reason` refuses
  one with no rule or no reason, and refuses an `eslint-disable` outright: the config reads only `oxlint-disable`,
  so an `eslint-disable` suppresses nothing while looking as if it does. A disable that suppresses nothing is
  already an error (`reportUnusedDisableDirectives`), so a stale one is deleted, not explained. Where a small
  change to the code removes the need (a stable value, a truer type), that change comes first.
- **No explicit `any`.** `typescript/no-explicit-any` is an error in source and tests alike, and the repo holds
  none and no disable of it. A value of unknown shape is `unknown`, narrowed where it is read; a function type that
  must fit every signature is `(...args: never[]) => unknown`.
- **console.log is a command line tool's stdout.** Shipped code writes each line with its intent:
  - an app's trace lines go through `debugLog` (`packages/workbench/src/lib/debug-log.ts`, each product's
    `docs/specs/003-system-architecture/console-logging.md`);
  - a Worker's event (a sweep's counts, an item created, a pairing) is `console.info`, which Workers Logs and
    `wrangler tail` record at the info level;
  - something that went wrong is `console.warn` or `console.error`.

  `eslint/no-console` refuses `console.log` everywhere but tests (`*.test.*`, `*.spec.*`, `e2e/`) and scripts
  (`scripts/`, the MCP packages' `eval/`), where what a tool prints is its output. A command line tool outside
  those folders (the migrate CLI) says so in a reasoned `oxlint-disable no-console`. Files outside every
  workspace (`.github/scripts/`, the root `scripts/`, each product's own `scripts/`) are tools by definition and
  print freely.

## Copies across products

The five products were forked from one another, and code two or more of them need belongs in `packages/`
as `@liveworkspace/*` ([structure.md](structure.md), "Getting there, safest first"). The Checks job's **No
new copies across products** step (`.github/scripts/duplicate-guard.mjs`, also the pre-push hook's first
step) lists the non-test source files (`.ts`, `.tsx`, `.js`, `.mjs` and the rest) that are byte-identical
in two or more of `livediagram/`, `liveplanner/`, `livedocuments/`, `livedesign/`, `livehuddle/` and
`liveknowledge/`, and
compares them with the committed baseline, `.github/scripts/duplicate-baseline.txt` (the copies that
existed when it came in, one group per line). It leaves out generated files, each workspace's tool configs
(`oxlint.config.ts`, `vitest.config.ts` and the like, a few lines over the shared config packages that every
new package carries) and a product's thin binding, since that is how a move ends. A binding is either a
file whose only statements are `export … from '@liveworkspace/…'`, or a door that hands the product's own
modules to a shared factory (`export const usePanelDock = createUsePanelDock(panelLayout)`): its text can
match in two products while each binds different code. A door holds only imports, re-exports, types,
calls assigned to a `const`, bare calls and functions whose body is one `return` of a call, each call to an
imported name and at least one to a `@liveworkspace/*` one, with no control flow, classes, JSX, operators or
block bodies, so a copied data table or helper never counts as one.

- **It fails** when a group appears that the baseline doesn't hold, or a baseline group gains a copy, and
  names the files: move the module to a package instead of copying it.
- **It also fails** when a baseline group no longer exists as listed: moved to `packages/`, changed in one
  product only, renamed or deleted. Run `node .github/scripts/duplicate-guard.mjs --update` and commit the
  smaller baseline, so it stays tight. A removal that deletes one copy of a group (a feature leaving a
  product) needs that `--update` too.
- **The baseline only shrinks:** `--update` refuses to write while there is a new group or a new copy.
- It reads blob hashes from the index (`git ls-files -s`) and opens one copy per identical group, to spot
  a binding: about 0.15 seconds on the whole repository (1,340 files in 420 groups). Its tests run with
  `node --test .github/scripts/*.test.mjs`.

## File size

A source file over 800 lines holds several concerns, and the rule is no god files: new features go in
focused modules and a big file splits on cohesion, with the original kept as the entry that re-exports
its pieces so no importer changes. The Checks job's **No new files over 800 lines** step
(`.github/scripts/file-size-guard.mjs`, also in the pre-push hook) counts the lines of every tracked,
non-test source file in the repository (generated files and `.d.ts` declarations aside) and compares the
ones over 800 with the committed baseline, `.github/scripts/file-size-baseline.txt`: flat data files
(tables, catalogues, registries of strings), which are exempt, and the real code still waiting for its
split.

- **It fails** when a file that the baseline doesn't list passes 800 lines: a new file, or one that grew.
  Split it instead.
- **It also fails** when a listed file is back at 800 lines or under, or gone. Run
  `node .github/scripts/file-size-guard.mjs --update` and commit the smaller baseline, so it stays tight.
- **The baseline only shrinks:** `--update` refuses to write while a file outside it is over the limit.
  A listed file may grow (a data file gains rows), since the list is the exception, not a size cap.
- It takes about 1.2 seconds of CPU time on the whole repository, most of it reading the files. Its
  tests run with
  `node --test .github/scripts/*.test.mjs`.

## One MCP address

No page, help article, README, setup screen or listing names an app's old MCP host (`mcp.<app>.app`, or its
staging twin): the one address is `https://mcp.liveworkspace.app/mcp`. The Checks job's **One MCP address** step
(`.github/scripts/old-mcp-host-guard.mjs`) reads every tracked text file and fails on one outside the MCP Worker,
tests, the migration note, specs and the developer docs. Every group runs it, so a change that touches only
marketing or help files is covered. Its tests run with `node --test .github/scripts/*.test.mjs`.

## One path for markup

Every raw HTML sink goes through `packages/trusted-types/src/html.ts` (livediagram/docs/specs/016-platform/trusted-types.md,
"One path for markup"): `htmlProps` for a React element, `setHtml` and `setSrcdoc` for the DOM, each taking a
`SafeHtml`. The Checks job's **One path for markup** step (`.github/scripts/raw-html-guard.mjs`, also in the
pre-push hook) reads every tracked non-test source file in the repository and fails on a raw sink anywhere else:
`dangerouslySetInnerHTML`, an assignment to `innerHTML`, `outerHTML` or `srcdoc`, `insertAdjacentHTML`,
`createContextualFragment`, `setHTMLUnsafe`, `parseHTMLUnsafe` or `document.write`. It names each file and line.
There is no baseline: none is left. Tests, e2e specs and CI's own scripts are left out, since they never ship.
It reads about 14,400 files in about 1.5 seconds of CPU time (measured 2026-11-09), and its tests run with
`node --test .github/scripts/*.test.mjs`.

## Drift report

livehuddle was forked in-tree from livediagram and both carry the meeting kit (Avatar mode, the Spaces,
the Timer, the quick vote, Bring Focus), so the two copies drift as each changes on its own. The rest
of Workshop mode leaves livehuddle with Work Tracker #423, and its files move to "only in livediagram"
as that card's parts land. The Plan job's **Drift report** step (`.github/scripts/drift-report.mjs`)
compares `livediagram/` and `livehuddle/` file by file, with the product names ignored (`livediagram`
and `livehuddle` in any case, in paths and contents, read as one word), and writes to the run's
summary how many files are identical, changed or in one product only, per app and package, with
`docs/specs` and the rest of `docs` as rows of their own. It reads only the files git tracks, each
once (about 11,000 files in about 0.4 seconds), and it informs and never gates: it always exits 0 and
the step has `continue-on-error`. The owner reads it to pick the next extraction to `packages/`
(livehuddle's [Build plan](../livehuddle/docs/specs/005-project-roadmap/build-plan.md#keeping-the-two-products-from-drifting));
both products' AGENTS.md list the features they share. Locally: `node .github/scripts/drift-report.mjs`.

## Coverage report

Each pull request gets a coverage report in its description, below a `---` separator between two hidden
markers (`<!-- liveworkspace:coverage-report:start -->` and `…:end -->`). A description edit notifies no
one, where a comment emails every watcher. Each run replaces only that section and keeps the author's
text around it; an unchanged report writes nothing.

- **Where the numbers come from:** CI's own lcov files, not a coverage service, so it works on any
  repository, public or private. The Tests job (`test:coverage` workspaces) and each editor shard keep their
  `lcov.info` files as artifacts, `coverage-<group>-tests` and `coverage-<group>-editor-<shard>`, for 30
  days. Codecov still receives its uploads, but the report doesn't depend on them.
- **What it shows:** patch coverage (the lines the pull request adds, from `git diff` against its
  base, matched to the lcov lines of the merge commit the run tested), and one row per product the
  run reached: `main`, the pull request and the change, plus how many lines aren't covered.
- **The base:** for each artifact the pull request's run kept, the newest run on `main` that kept the
  same one (a run on `main` keeps only the groups it reached), so a product is compared like with
  like. A product with no run on `main` within 30 days shows `n/a`. When GitHub refuses a download (a 503 over the account's
  egress limit, say), that base shows `n/a` too, and when the pull request's own coverage can't be
  downloaded the section says coverage was unavailable this run; the job never fails for either.
- **How it runs:** the `coverage-report` job in `ci.yml`, after Tests and the editor shards,
  `.github/scripts/coverage-report.mjs`. It informs and never gates: it isn't part of the **CI** check
  and its failure never fails a pull request. `COVERAGE_REPORT_DRY_RUN=1` with `BASE_DIR` prints a
  report from local artifact folders; its pure parts are tested by `node --test
.github/scripts/*.test.mjs`, which the platform's Checks run.

## Editor coverage floors

The five editors (livediagram, liveplanner, livedocuments and livehuddle's `apps/editor`, livedesign's
`apps/live`) hold most of each product's tests and have no per-file thresholds. Their coverage is held by a
ratchet instead: it may never fall, and its floor rises as tests are added.

- **Where it runs:** the `editor-coverage` job in `ci.yml` (**Editor coverage floors**), after the editor
  shards, on pull requests and pushes to `main`. It is part of the **CI** check. It downloads the reached
  editors' `coverage-<group>-editor-<shard>` artifacts and runs `.github/scripts/coverage-floors.mjs`, which
  merges each editor's shards with the lcov reader the coverage report uses (`.github/scripts/lcov.mjs`; a
  line is covered when any shard hit it, a branch when any shard took it).
- **Why not in `vitest.config.ts`:** each shard runs a third of the files, so a per-shard threshold
  would judge a slice. Only the merged result is the editor's coverage.
- **The floors:** `.github/scripts/coverage-floors.json`, per editor its line and branch coverage in
  percent, each the measured value less 0.3 points of slack, rounded down to one decimal. The slack is
  there because moving code between files (a split, a move to `packages/`) shifts coverage a little,
  and a floor at the measured value would turn red at random. The job fails when either is below its
  floor, and fails when a shard kept no coverage or an editor has no floor.
- **A shard the listing missed:** the download lists the run's artifacts once, and the listing can lag an
  upload. Run 42826405532 (2026-11-10) missed liveplanner's second shard, finalised 13 seconds before the
  list, and judged the other two: 64.93% of lines against a floor of 80.7%, a fall that never happened. So
  **Fetch any shard the listing missed** asks the script (`--missing`) which shards the plan reached and the
  folder lacks, and fetches each by name (`gh run download`), up to six times 10 seconds apart. An editor
  still short a shard is not judged at all: the job fails on the missing shard alone, never on a slice's
  coverage.
- **Raising them:** when an editor beats a floor by 0.8 points or more (the slack plus half a point
  gained), the job says so in a notice (it does not fail). Raise it in the same pull request: download
  the run's editor artifacts into one folder with
  `gh run download <run> --pattern 'coverage-*-editor-*' --dir <folder>`, then run
  `node .github/scripts/coverage-floors.mjs --update <folder>`. `--update` sets each floor the same 0.3
  below what it measures, only ever raises a floor, and adds a floor for an editor that has none.
- **Lines, not Codecov's hits:** the floors count a line as covered when it ran. The coverage report counts a
  line with a branch never taken as partial, not hit, so its percentages read a little lower.
- **Locally:** the pre-push hook runs each reached editor once without coverage and never checks a floor;
  coverage would slow every push several times over. `node --test .github/scripts/*.test.mjs` tests the
  script.

## Before a push

A **pre-push hook** runs the fast checks CI's Checks job would fail on, and the tests the push reaches,
so a deterministic failure shows up on the machine in minutes rather than on CI later. Whole suites,
the editors' coverage floors and E2E are CI's: running them on every push took up to half an hour, loaded a
machine several agents share, and timed out tests the change never touched.

The hook clears git's `GIT_DIR` and its kin before it runs anything: the tests it runs make throwaway repositories,
and with those set their git commands reached the repository being pushed instead (on 2026-11-25 one made it bare and
committed to the branch).

**What still got through** (pull request runs of CI and E2E, 18 to 23 November 2026: 926 runs, 144 with a
failed job), and what the hook does about each since 2026-11-23:

| Failure on CI                                                                                                                                                                                                          | Runs | Why the hook let it by                                                                                                                                                                                                 | Now                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A repo-wide guard test in Tests (platform): the Callout guard, the site's dark-pair and hover-tie guards, next-config's history-state and apps-use-shared scans                                                        | 16   | The guard lives in a workspace the push never touched (the offender was in another), so no step ran it. In 6 of the 16 the offender was already on `main`, merged green by a pull request whose CI never ran the guard | The scan tests of every suite that reads what the push changes; the same on the push merged with `origin/main`; and CI now runs those suites on the pull request that adds the offender (`turbo.json`) |
| Coverage thresholds step, a real threshold (a new function or branch with no test)                                                                                                                                     | 7    | Coverage was CI's alone                                                                                                                                                                                                | A changed workspace that enforces thresholds runs its suite with coverage                                                                                                                              |
| Coverage thresholds step, a failing test (the step is also those workspaces' test run): help-centre and naming guards that read the repository, an api's generated manifest, tests in a dependent of a changed package | 31   | 13 were scan tests the related run cannot see; 6 were timing tests; the rest fail only in a dependent of the changed package, or skipped the hook                                                                      | The scan tests as above. A test in a dependent that does not read files is still CI's                                                                                                                  |
| Copies and file size guards (each fails every Checks job at once, and the platform's CI script tests)                                                                                                                  | 8    | The hook runs both, so the push skipped it (`--no-verify`), or the copy only existed once the branch met `main`                                                                                                        | Both guards also run on the push merged with `origin/main`; `pnpm prepush:quick` for a `--no-verify` push                                                                                              |
| Format check, speed budgets                                                                                                                                                                                            | 6    | The hook runs both, so the push skipped it                                                                                                                                                                             | `pnpm prepush:quick`; format also at the commit (pre-commit hook)                                                                                                                                      |
| Lint and type check                                                                                                                                                                                                    | 14   | 8 were a break the branch did not make (on `main`, or on the branch it was stacked on); 4 were Dependabot's; 2 skipped the hook                                                                                        | Unchanged: the hook runs both; a break that needs two merges is CI's                                                                                                                                   |
| The site's build: `explorer.html` over its first-load budget by under 0.5 KiB (fails four products' Smoke build and Sites audit and the platform's Build)                                                              | 7    | The hook builds nothing                                                                                                                                                                                                | `pnpm prepush:quick --site-build` (the build takes minutes, so it is never automatic); the failure names that command                                                                                  |

Measured on a quiet machine (2026-11-23, a change to three shared packages and all six editors): about
eleven minutes, 82% of it the test runs, one after another; lint and type check were 18%, most of it
replayed from turbo's cache. So the test runs go a few at a time, a change that reaches most of a suite
leaves that suite to CI, and the telemetry chart tests run once.

What the checks added on 2026-11-23 cost, measured the same day on one small push (a one-line change to
`@livehuddle/avatar`, lint and type check replayed from turbo's cache, a load of 10 on 10 cores): the hook
took 15 s before and 40 s after, 57 s when `main` had moved on. Of the extra time, 13 s is the help
centre's guard tests, which read the whole repository and so run on every push; 6 s is the package's suite
with coverage (13 s) in place of its related run (7 s); 17 s is the guards on the merge with `main`.
`pnpm prepush:quick` took 45 s on the same push, 59 s with the merge. Each of three planted faults stopped
it: a hand-tinted note box in an editor (43 s, the Callout guard), a function without a test in a gated
package (41 s, its thresholds), and a note box already on `main` (85 s, the merged guards). At a load of
100 the same runs took three to seven times as long.

- `pnpm install` installs it: the root `prepare` script runs `scripts/git-hooks/install.mjs`, which
  points `core.hooksPath` at the tracked `.githooks/` (for every worktree of the repository). It skips,
  saying so, when `CI` is set or outside a git work tree, and it never rewrites a `core.hooksPath` that is
  already set, to any value (the setting is shared by every worktree, so an install in one must not
  change it for the rest).
- A worktree that installed only some packages needs no `--no-verify`: when the root or a changed
  workspace has no `node_modules`, the hook first runs a frozen, filtered install of the groups'
  packages and what they depend on (`pnpm install --frozen-lockfile --ignore-scripts --filter=<name>...`).
  A root with no `node_modules` gets a root-only install first, because the planner runs turbo.
  `--ignore-scripts` keeps `prepare` from running, so `core.hooksPath` stays as it is.
- `.githooks/pre-commit` runs `scripts/git-hooks/pre-commit.mjs`: Prettier over the staged files, from
  each product's folder so its ignore file applies, as CI's format check does. It costs about a second a
  folder (3 s for 19 files across 7 folders, measured 2026-11-23), so it runs even where pushes skip the
  pre-push hook, and catches the format slips that were the commonest Checks failure left. It skips,
  saying so, when Prettier is not installed; `git commit --no-verify` skips it.
- `.githooks/pre-push` runs `scripts/git-hooks/pre-push.mjs` (the plan; `pre-push-run.mjs` runs it; tests:
  `pre-push.test.mjs`, on the platform's CI script tests). It takes the merge base with `origin/main` and asks CI's planner
  (`ci-plan.mjs`) which groups the change reaches. It runs every step and lists all that failed at the
  end, in the steps' own order, so one push shows everything there is to fix (a failed install alone ends
  the run: nothing after it could pass):
  - once: the copies guard, the file size guard and the markup guard;
  - per group, as `ci.yml`'s Checks job does: lint and type check, the format check and the
    speed-budget guard;
  - per workspace the push changes: `vitest related` on its changed code files (every test that imports
    one, and a changed test itself), then its guard tests, which scan files and so are never "related":
    the tests at its root and in `app/`, `lib/small-text-contrast.test.ts`, an api's `src/openapi`
    tests (stale generated schemas) and every `*guard.test.*`;
  - **coverage thresholds**: a changed workspace that enforces them (a `test:coverage` script that runs
    vitest, and `thresholds` in its vitest config: 61 workspaces) runs its whole suite with coverage in
    place of the related run, so a new function without a test fails here. Measured on a machine at a
    load of 50 on 10 cores: `@liveplanner/items`, the largest (182 test files), 31 s and 57 s of CPU
    time; `@livehuddle/avatar` 24 s; a product's `agent-verbs` 26 s of CPU time. Left to CI, each
    keeping its related run: the six product apis (140 to 252 test files, 46 s to 176 s measured:
    `COVERAGE_ON_CI`), any suite over 200 test files (`COVERAGE_MAX_FILES`: `@liveworkspace/workbench`,
    546), and the editors, whose floors CI checks across three shards. This run judges no speed budget:
    it is `vitest run --coverage` without the `vitest-budgets` rerun, and under coverage `cpuBudgetMs`
    and the growth ceilings are unbounded ("Speed budgets"), so a loaded machine cannot fail it on CPU
    time. The budgets are CI's, and the related run's where a workspace keeps one;
  - **the suites that read what the push changes** ("Suites that read other workspaces"), though the
    push never touches them: each runs its scan tests, the tests that read files (`readFileSync`,
    `readdirSync`, `git grep` ...) or are named `*guard.test.*`, found with one `git grep`
    (`scripts/git-hooks/pre-push-guards.mjs`). That is the Callout guard for a change to any `.tsx`,
    next-config's scans for any script, the site's style guards for a change under `packages/`, and
    the help centre's edition guards (its repo paths, UI labels and naming tests) for any change. All
    of them together took 20 s here at a load of 36. Guard tests get a minute each (`--testTimeout`):
    they assert what they find, not how long it took, and at a load of 100 `git grep` alone passed
    vitest's 5 s;
  - **the repo guards on the push merged with `origin/main`**, when `main` has commits the push lacks
    (`scripts/git-hooks/merged-guards.mjs`). CI checks that merge, not the branch, so a branch can
    pass alone and fail there: `main` gained a guard, another pull request merged an offender, or
    both sides added the same code. The hook fetches `origin/main` (20 s at most, skipped without a
    network), merges without touching the branch or the work tree (`git merge-tree`), checks the
    result out as a temporary worktree, and runs the copies, file size and markup guards and the
    reading suites' guard tests there, on this worktree's `node_modules` (linked in for every
    workspace). A suite with five scan tests or fewer runs them all (next-config's scans, the Callout
    guard); a large one runs its `*guard.test.*` files only, and no `.tsx` test runs there (its setup
    file resolves outside the temporary tree). Every suite's scan tests took 104 s of CPU time, so the
    rest stay with the push's own run and CI. A merge with conflicts is skipped and says so. Measured:
    30 s of CPU time; 23 s at a load of 50 on 10 cores, 69 s at a load of 90;
  - the CI script tests (`.github/scripts/*.test.mjs`, `scripts/git-hooks/*.test.mjs`, 4 s), when the
    push changes a file in either folder;
  - **a change that reaches most of a suite leaves it to CI.** Before anything runs the hook asks vitest
    what each changed workspace's change reaches (`vitest list --filesOnly --changed <merge base>`, a
    second or two each, four at once). Where that is 80% or more of a workspace's test files, and it has
    20 or more, the related run would be the whole suite (a change to `packages/explorer`'s `errors.ts`
    reached all 124 of its test files): only the workspace's changed tests run, the hook says how many
    files the change reaches, and CI runs the suite, as it does anyway. A workspace vitest cannot answer
    for runs what `related` finds, uncapped;
  - once, when the push changes a product's code: the site's metric-emitters test for each such product
    (a telemetry event with no chart), in one run. Where the site itself changed, the tests of that kind
    its change reaches join that run and its related run leaves them out, so none runs twice (six ran
    twice, 14,000 tests, when six catalogue files changed).
- **The test runs go a few at a time**, after the checks: one for every four cores, three at most, each
  with an even share of the cores as its workers, its output kept until it ends (a pass is one line, a
  failure prints in full).
- When half the cores are already busy, the test runs go one at a time and each is capped at two workers,
  so a starved CPU doesn't fail timing tests.
- It compares the push with `origin/main`; `PRE_PUSH_BASE_REF=<ref>` names another ref, for a branch
  stacked on one that has not merged.
- It checks only a push of the checked-out `HEAD` (`git push origin HEAD:<branch>` included); a push of any other commit, a tag or a deletion
  passes and is left to CI. Nothing changed since the merge base also passes.
- One run at a time on the machine: a push made while another's checks are running waits its turn,
  for up to 15 minutes, then skips and says so.
- It finds `pnpm` (which turbo needs) through corepack shims in the temp directory when `pnpm` isn't on
  `PATH`. `git push --no-verify` skips it; CI still runs everything, E2E included.
- **Before a push with `--no-verify`, run `corepack pnpm prepush:quick`** (`pre-push.mjs --quick`): the
  same plan without lint, type check and the related test runs, so what is left is the guards, the format
  check, the guard tests, coverage thresholds and the merged guards. It needs no push, checks the
  checked-out `HEAD` against `origin/main`, never waits behind another push's checks, and says at the
  end what it left out. Most `--no-verify` pushes are a helper's, made while another push's checks hold
  the machine; this is the part of the hook that is cheap enough to run anyway.
  `corepack pnpm prepush:quick --site-build` also builds liveworkspace's site, which ends in its
  first-load budget (`liveworkspace/apps/site/scripts/first-load-budget.ts`): worth it for a change to
  the site or to a package its front door or Explorer loads.
- A change to something every workspace leans on (the root config, the parts of `.github/` every CI job
  runs: "Only what changed") reaches every group's lint, type check and format, as on CI; turbo's cache
  replays what hasn't changed. The rest of `.github/` forces nothing, here and on CI (`ci-run-all.mjs`).
  Where such a change reaches no platform workspace, `@liveworkspace/vitest-config` stands in, so the
  platform's Checks job still runs the guards and the CI script tests on it.

## Deploys

Every Worker deploys from here, to the liveworkspace Cloudflare account its `wrangler.toml` pins:
each product's api, sites and router, and the platform's services, site and one MCP (an app's MCP is a package that one MCP runs).

- **Staging** follows `main` (`deploy-staging.yml`): when CI passes for a push to `main`, the newest
  commit on `main` whose CI passed deploys to every Worker's `[env.staging]`, whichever run finished, so
  a steady stream of merges never holds staging back. A run is skipped only when staging already runs
  that commit or a newer one. Runs queue rather than cancel, so a deploy is never cut off halfway. It can also be run by hand, with **all** to redeploy every Worker. A run by hand skips the
  check for `main`'s tip and deploys the head of the branch it was started on, recording it as what
  staging runs, so production's default then ships that commit.
- **Production** is a manual gate (`deploy-production.yml`): run **Deploy Production** from the Actions
  tab, or `gh workflow run deploy-production.yml`. By default (**Deploy Staging Tip**) it ships
  exactly what staging runs; **Deploy Latest Main** ships `main`'s tip instead, to move faster than
  staging (`gh workflow run deploy-production.yml -f source='Deploy Latest Main'`). A `ref` ships
  another commit instead of either; one older than production's own (a rollback) redeploys every Worker, as
  **all** does. Required reviewers on the `production` environment, if set in the repository's
  settings, add a second gate before anything deploys.

**Only what changed.** Each environment remembers the commit it last deployed in full, as a GitHub
deployment of that commit to the `staging` or `production` environment with the task `record` and a
`success` status (`deploy-record.mjs`, which every reader goes through). A deploy asks Turborepo which workspaces changed since
then, with everything depending on them, using the plan CI uses (`ci-plan.mjs`, `PLAN_MODE=deploy`).
The Workers among them build and deploy, and the rest are left as they are; a held product's Workers (none today)
are never among them, even with **all**, and neither is a held Worker (`HELD_WORKERS` in `ci-plan.mjs`, none
today; a held Worker is still linted, typechecked, tested and built like any other). A binding to a Worker that is
not deployed fails the deploy of the Worker that names it, so a new Worker's service bindings in other Workers stay
commented out until it has deployed once (none today). A Worker none of whose
files or dependencies changed is never rebuilt or redeployed. A change to `.github/` or the Prettier
config alone deploys nothing. The record is written only when every Worker in the deploy succeeded, so a
failed one is retried by the next deploy. With no record yet, everything deploys.

- **Why a deployment, not a tag.** Until 2026-11-06 the record was the tag `deployed/<environment>`,
  force-pushed with the workflow's `GITHUB_TOKEN`. GitHub refuses that token a ref update it counts as
  changing a file under `.github/workflows/`, and the token can never hold the `workflows` permission:
  production's run of that day deployed its Workers, then went red at the tag. A deployment is not a
  ref, so it never meets that check; the record job needs only `deployments: write`.
- **Not the environment's own deployments.** The plan job names the environment (for its reviewers),
  so GitHub also records a deployment there, of the workflow's commit with the task `deploy`, marked a
  success once the plan finishes. That is neither the commit deployed nor proof the Workers deployed,
  so the readers take only `record` deployments: the newest one with a `success` status among its
  statuses (a newer deployment can mark it `inactive` afterwards).
- **The old tags.** A reader that finds no `record` deployment for an environment falls back to its
  `deployed/<environment>` tag, so the first deploy after the switch still plans from the right
  commit. Nothing moves the tags any more; once both environments have a record they are history.
- **A failed record is a warning, not a red run.** The Workers have deployed by then, so the record
  job never fails the run: it writes a warning and the summary says the record is missing. The next
  deploy then plans from the older record and redeploys a little more, which is safe. Reading the
  record is different: a deploy that can't read it stops before deploying anything.

**The CLI.** Once every tier has deployed, Deploy Production's **Publish the CLI** job
(`.github/scripts/cli-release.mjs`) builds the `liveworkspace` package at the version npm holds as `latest` and compares
every file with that version's tarball (the build is deterministic, so the same source gives the same bytes). The
same files publish nothing; any difference publishes the next patch. A version in `liveworkspace/apps/cli/package.json`
above npm's (a minor or major step made in a pull request) publishes as written. npm trusted publishing proves the
job by GitHub's OIDC token (`id-token: write`, npm 11.5.1 or later), so there is no npm secret, and each release
carries provenance. Staging publishes nothing. A rollback to a commit before the one CLI publishes nothing; a rollback
after it publishes that commit's CLI as the next patch, so the CLI on npm matches the APIs it talks to.

**Order.** Three tiers, each waiting for the one before: first each product's api and every
liveworkspace Worker but the site (with D1, migrations apply before the code: `wrangler d1 migrations
apply`), then the sites, then the routers in front of them. Three exceptions
(`TIER_OF` in `ci-plan.mjs`): accounts deploys with the sites, once every Worker that checks its tokens
accepts the issuer it signs with; liveworkspace's bare-domain redirect with the routers, once
`www.` answers; and liveworkspace's one MCP (`apps/mcp`) with the sites, after the apis it binds (it runs every app's MCP package; the apps have no MCP Worker of their own). A failing tier stops the ones after it.

**Jobs.** A tier's Workers deploy in a few jobs, not one each: the services and apis in one job, the
sites in one job per product (liveworkspace's site and accounts together), and the routers in one job.
Each product's Sites job holds two Workers (its editor and marketing). Every app's help is
liveworkspace's one help Worker (`liveworkspace-help`), which deploys in Sites (liveworkspace) and builds
six static exports, one per scope (`builds: 6` in the plan), so its job's limit counts it as six site builds.
The plan names each Worker's group (`deploy-group.mjs`), and each group's job checks out and installs
once, then deploys its Workers one after another (`node .github/scripts/deploy-group.mjs`). The plan and
the group jobs run the deploy workflows' own `.github/scripts` (from `github.workflow_sha`, the newest
main) over the commit being deployed, so a change to a workflow and its scripts together can't meet an
older commit's scripts: on 2026-11-04 the deploys of commits from before the grouped jobs planned no
groups and failed until main's CI caught up. Before
2026-11-04 every Worker had a job of its own: a production deploy was about 40 one-minute jobs, each
waiting for a runner behind pull requests' CI (a median 8.4 minutes, up to 25, measured that day), and
half of each job was the same checkout and install. Now a full deploy's Workers queue for a runner 8
times (1 job, then 6 side by side, then 1) instead of about 40, and each group's job has a limit sized from the
measured step times: 10 minutes, plus 6 per site build and 2 per other Worker, plus 4
per Worker for its deploy's retries (below), with 15 minutes for any one command.

- **Each Worker is visible.** Its output is a log group of its own, named for it, and the job's summary
  lists every Worker with its result, the step it failed at, and its time.
- **One failure doesn't hide the rest.** A Worker whose step fails stops there (a failing migration
  never deploys the code after it), and the group goes on with its other Workers. The job fails at the
  end when any Worker failed, which stops the tiers after it, as before, and leaves the record where it was.
- **A Cloudflare API blip retries.** A `wrangler deploy` step runs up to twice more, after about 30
  seconds and then 120, but only when its output shows a transient Cloudflare API failure
  (`isTransientCloudflareError` in `deploy-group.mjs`): `Received a malformed response from the API`
  with a 5xx status, `A request to the Cloudflare API (...) failed` with `[code: -1]` (wrangler's own
  retries gave up) or a 5xx, or a 502, 503, 504 or 524 on a request to the account's API. Any other
  failure (auth, validation, build, config) fails at once, as before, and a D1 migration step never
  retries. Wrangler's own retries run within seconds, inside the same blip: on
  2026-11-12 two production deploys failed that way (a 524 on livediagram's former MCP Worker's version
  upload, and asset uploads for liveplanner's editor and livedesign's former help Worker), each costing a rerun and
  another approval of the gate. A deploy that runs out of its 15 minutes is a plain failure too, and
  the limit runs on wrangler itself (under coreutils `timeout`), so it never outlives its step. The
  step's output still streams to the log (through `tee`), and the
  log and the job summary say when a Worker retried. A healthy deploy pays nothing for it; during a
  Cloudflare incident each affected Worker takes at most about 2.5 minutes longer, which the job's
  limit allows for.
- **A new database.** Before its migrations, each Worker with D1 runs `ensure-d1.mjs`. A pinned `database_id`
  costs nothing: no API call. A new Worker can leave the id as the placeholder
  `00000000-0000-0000-0000-000000000000`: the step finds the database by its `database_name` (`wrangler d1 list`),
  or creates it in Western Europe (`--location weur`, where every other database is) and reads its id (from wrangler's
  output, JSON or TOML, else by name), and writes the id into that
  job's checkout of `wrangler.toml` for the migrations and the deploy. The repository is never changed: the job's
  notice names the id, to pin in `wrangler.toml` so remote reads and the next deploy go straight to it (until then
  each deploy finds it by name again). Before 2026-11-25 the owner created each database by hand and the Worker was
  held until then.
- **A retry is safe.** Re-running a failed job deploys its whole group again, the Workers that
  succeeded included. That is harmless: `wrangler deploy` of the same commit puts up the same code and
  vars again, and `wrangler d1 migrations apply` skips the migrations already applied.

**What a deploy writes.** Code and plain vars: a static site's build (with its build id and its
product's hosted build vars, and on staging the staging one MCP's address), built from full history for the help centre, whose sitemap dates each article by its last commit, and a product api's
hosted vars (`apps/api/hosted-vars.json`, checked on the live deployment afterwards). Where Pro is on (`PRO_ON` in
`deploy-group.mjs`: staging and production), every Worker deploys with `--var PRO_ENABLED:true` and every site builds
with `NEXT_PUBLIC_PRO_ENABLED=true`, over each `wrangler.toml`'s `"false"`, which a fork's deploy keeps. Secrets are not
written by the Workers' deploys: they survive a deploy. The plan job sets only the service keys that are missing
(below). The only credential is the repository secret **`CLOUDFLARE_API_TOKEN`**: a token for the liveworkspace
account with Workers Scripts and D1 edit rights (Workers Scripts edit covers a Worker's secrets).

**Service keys** ([liveworkspace/docs/specs/001-platform-scope/service-keys.md](../liveworkspace/docs/specs/001-platform-scope/service-keys.md)).
Every Worker secret is in one manifest, `.github/scripts/service-keys-manifest.mjs`: its holders (the Workers that
hold it, the name each holds it under, and whether each sends it, receives it, or both), its kind (internal,
generated; pasted, from outside, typed in once at install; manual, a one-off set by hand) and whether it rotates.

- **Install.** `corepack pnpm keys install --env <staging|production>` generates every internal secret no holder has
  and sets it on exactly its holders, and asks once for each pasted one, kept in the gitignored
  `.self-host/secrets.<environment>.json`. `corepack pnpm keys check --env <environment>` reports what is missing.
- **Top-up on every deploy.** After the plan, when anything is planned, the plan job installs wrangler and runs
  `service-keys.mjs top-up`: it lists every holder's secret names (`wrangler secret list`, six at a time) and, for
  each internal secret no holder has, generates it and sets it on every holder (`wrangler secret bulk`, the values
  on stdin), before the first tier deploys. A secret every holder has is never touched, so production keeps its keys
  until a rotation; one only some holders have is named in a warning, for the Rotate action to fix. A holder
  wrangler can't find gets secrets only when this deploy ships it. Pasted secrets are never set here. The plan job's
  limit is 10 minutes for it; a failure fails the plan, so nothing deploys without its keys.
- **Rotate service keys** (`rotate-service-keys.yml`, `workflow_dispatch` with `staging` or `production`; a monthly
  `schedule` is written out and commented, so it is off; concurrency group `service-keys-<environment>`, which never
  cancels a deploy). Every internal secret marked rotatable gets a new value in three phases, one secrets update per
  Worker each, none needing the old value: (1) each receiver gets it as `<KEY>_NEXT` and accepts both; (2) each
  sender switches: a Worker that only sends gets it as `<KEY>`, one that also receives gets
  `SERVICE_KEYS_SEND_NEXT=true`, so its env sends `<KEY>_NEXT` while it still accepts the old key; (3) each receiver
  gets it as `<KEY>` and loses `<KEY>_NEXT` and the flag. Each Worker's update is retried twice. A secrets update
  restarts that Worker's Durable Objects, so live sessions reconnect up to three times: run it off-peak. A run that
  stops leaves everything working; it names the pairs a re-run would break until its phase 2 reaches them. Never
  rotated, and listed as skipped: pasted and manual secrets, `BETTER_AUTH_SECRET` (it would sign everyone out), the
  VAPID keys (push subscriptions), `AI_KEY_SECRET`, `DRIVE_TOKEN_KEY` and `WEBHOOK_KEY` (they seal stored data),
  `GRANT_SIGNING_KEY` (outstanding grants) and the accounts client secrets.
- **No value in any log.** Values are generated in process, piped to wrangler on stdin, masked with `::add-mask::`
  in Actions, and scrubbed from wrangler's output; the job summary names Workers and secrets, never values. A test
  with a fake wrangler fails if a value reaches any output.

**Zone settings.** A deploy writes Workers and their routes, never a zone's settings; what the code relies on is
recorded here, so it can't drift silently.

- **HTTPS only** is in code, not in a zone setting: every router and `liveworkspace-redirect` answer plain HTTP with a
  redirect to HTTPS (`@liveworkspace/sites/https-redirect`, liveworkspace/docs/specs/010-site/site.md "Only over HTTPS").
  Turning on **SSL/TLS > Edge Certificates > Always Use HTTPS** in each zone (liveworkspace.app, livediagram.app,
  liveplanner.app, livedocuments.app, livedesign.app, livehuddle.app) is an optional belt-and-braces step: it also
  covers the platform services' own `/api` routes on liveworkspace.app and `staging.liveworkspace.app`'s pages, which
  no redirecting Worker fronts. It was off in every zone on 2026-11-15 (`http://www.` answered `200`); it is on in
  liveworkspace.app since 2026-11-24, so plain HTTP there is answered at the edge and runs no Worker.
- **HSTS preload** is not set: the sites send `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
  Adding `preload` and submitting to hstspreload.org is the owner's call, once every subdomain is HTTPS-only.
- **liveworkspace.app's zone** (set in the dashboard on 2026-11-24): minimum TLS 1.2; 0-RTT, Early Hints and Smart
  Tiered Cache on; Browser Cache TTL "Respect existing headers" (the Workers and `_headers` set every response's
  `Cache-Control`); Email Address Obfuscation and Automatic HTTPS Rewrites off (they rewrite HTML at the edge, which
  the Trusted Types CSP doesn't need and the pages don't use); DMARC Management on (it adds Cloudflare's `rua`);
  a CAA record (`0 issue "letsencrypt.org"`, to which Cloudflare adds its other CAs); alerts for Advanced Certificate
  events and HTTP DDoS attacks. One rate limiting rule, "Auth abuse limit", blocks an IP for 10 s past 10 requests in
  10 s to `/api/auth/sign-in*`, `/api/auth/guest*` and `/api/auth/delete-account/code*` (the token, JWKS and callback
  paths stay outside it, since apps and Workers call them often).
- **Staging stays out of search**: every staging host answers `X-Robots-Tag: noindex, nofollow`. The products'
  routers stamp it (`DEPLOY_ENV=staging`); on `staging.liveworkspace.app` the site's `public/_headers` sets it for
  that host and the help Worker sets it on a staging host (liveworkspace/docs/specs/010-site/site.md "Hosting").
