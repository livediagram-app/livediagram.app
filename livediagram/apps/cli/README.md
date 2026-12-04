# livediagram CLI

`livediagram` is the command line agents and scripts read, lint and change livediagram documents with. The
behaviour is specified in [CLI](../../docs/specs/015-api/cli.md) and its
[blueprint](../../docs/specs/015-api/blueprints/cli.md); the verbs themselves live in `@livediagram/agent-verbs`.

## Develop

This app is a library: `src/entry.ts` exports `run` and `nodeIo`, and the one npm package `liveworkspace`
(`liveworkspace/apps/cli`, [One CLI](../../../liveworkspace/docs/specs/023-cli/cli.md)) builds it in as the command
`livediagram`, the same as `liveworkspace diagram`. It has no bin and no build of its own.

```bash
corepack pnpm --filter @livediagram/cli test     # every suite runs on an in-memory CliIo
corepack pnpm --filter @liveworkspace/cli build  # the one CLI, every app's, into liveworkspace/apps/cli/dist
LIVEDIAGRAM_TOKEN=lwt_... node ../liveworkspace/apps/cli/dist/livediagram.mjs --help
```

`src/main.ts` runs one command from argv to an exit code; `src/io.ts` is everything it touches outside itself, which
`src/node-io.ts` provides for real (on @liveworkspace/cli-kit's `nodeIo`) and `src/testing/fake-io.ts` for the tests. Running it against a local stack is
in [Local development](../../docs/development/local-development.md#running-the-cli-from-source-optional).
