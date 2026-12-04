# livedocuments CLI

`livedocuments` is the command line agents and scripts read, lint and change livedocuments documents with. The
behaviour is specified in [CLI](../../docs/specs/015-api/cli.md) and its
[blueprint](../../docs/specs/015-api/blueprints/cli.md); the verbs themselves live in `@livedocuments/agent-verbs`.

## Develop

This app is a library: `src/entry.ts` exports `run` and `nodeIo`, and the one npm package `liveworkspace`
(`liveworkspace/apps/cli`, [One CLI](../../../liveworkspace/docs/specs/023-cli/cli.md)) builds it in as the command
`livedocuments`, the same as `liveworkspace doc`. It has no bin and no build of its own.

```bash
corepack pnpm --filter @livedocuments/cli test   # every suite runs on an in-memory CliIo
corepack pnpm --filter @liveworkspace/cli build  # the one CLI, every app's, into liveworkspace/apps/cli/dist
LIVEDOCUMENTS_TOKEN=lwt_... node ../liveworkspace/apps/cli/dist/livedocuments.mjs --help
```

`src/main.ts` runs one command from argv to an exit code; `CliIo` (`@liveworkspace/cli-kit/io`) is everything it touches outside itself, which
@liveworkspace/cli-kit's `nodeIo` provides for real and `src/testing/fake-io.ts` for the tests. Running it against a local stack is
in [Local development](../../docs/development/local-development.md#running-the-cli-from-source-optional).
