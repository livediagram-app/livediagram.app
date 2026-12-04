# liveworkspace CLI

`@liveworkspace/cli`, published on npm as `liveworkspace`, is the one package every app's command line ships in: the `liveworkspace` command and
each app's own (`livediagram`, `liveplanner`, `livedocuments`, `livedesign`, `liveknowledge`). It is specified in
[One CLI](../../docs/specs/023-cli/cli.md) and its [blueprint](../../docs/specs/023-cli/blueprints/cli.md). Each app's
commands live in that app's `apps/cli` (`livediagram/apps/cli`, …), which this package runs.

## Develop

```bash
corepack pnpm --filter @liveworkspace/cli test    # the suite's routing, on fakes
corepack pnpm --filter @liveworkspace/cli build   # dist/: one entry per command, shared chunks, Node 22+
LIVEWORKSPACE_TOKEN=lwt_... node liveworkspace/apps/cli/dist/livediagram.mjs --help
```

`src/main.ts` routes the words to an app (`src/apps.ts`) or answers them itself; `src/bin/` holds one entry per
command. Releases are published by Deploy Production (`.github/scripts/cli-release.mjs`).
