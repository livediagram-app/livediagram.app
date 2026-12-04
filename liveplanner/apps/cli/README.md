# liveplanner CLI

`liveplanner` is the command line agents and scripts read and change liveplanner plans (projects, in code) with. The
behaviour is specified in [CLI](../../docs/specs/015-api/cli.md) and its
[blueprint](../../docs/specs/015-api/blueprints/cli.md); the verbs themselves live in `@liveplanner/agent-verbs`.

## Develop

This app is a library: `src/entry.ts` exports `run` and `nodeIo`, and the one npm package `liveworkspace`
(`liveworkspace/apps/cli`, [One CLI](../../../liveworkspace/docs/specs/023-cli/cli.md)) builds it in as the command
`liveplanner`, the same as `liveworkspace plan`. It has no bin and no build of its own.

```bash
corepack pnpm --filter @liveplanner/cli test     # every suite runs on an in-memory CliIo
corepack pnpm --filter @liveworkspace/cli build  # the one CLI, every app's, into liveworkspace/apps/cli/dist
LIVEPLANNER_TOKEN=lwt_... node ../liveworkspace/apps/cli/dist/liveplanner.mjs --help
```

`src/main.ts` runs one command from argv to an exit code; `CliIo` (`@liveworkspace/cli-kit/io`) is everything it touches outside itself, which
@liveworkspace/cli-kit's `nodeIo` provides for real and `src/testing/fake-io.ts` for the tests. Running it against a local stack is
in [Local development](../../docs/development/local-development.md#running-the-cli-from-source-optional).
