# One CLI: blueprint

Derived from [cli.md](../cli.md). The spec decides; this file adds engineering precision, read from the code. Each
app's commands are that app's (`<app>/docs/specs/015-api/blueprints/cli.md`).

## Files

| File                                          | Role                                                                                                                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/cli/package.json`                       | The workspace package `@liveworkspace/cli`; its `version` is the source version (CLI-S1)                                                                                                |
| `apps/cli/src/apps.ts`                        | The five apps: id, accepted words, own command, one-line summary, and a lazy `import()` of the app's `apps/cli/src/entry.ts`                                                            |
| `apps/cli/src/main.ts`                        | `runSuite(argv, deps)`: top help, `--version`, `auth` and `telemetry` through the first app, `skill` through every app, an app's words to that app; anything else is exit 2 with a hint |
| `apps/cli/src/bin/<command>.ts`               | One entry per command; `run.ts` wires `runSuite` to `@liveworkspace/cli-kit/bin`'s `runBin`, each app's own `nodeIo`, and the one update check                                          |
| `apps/cli/scripts/build.mjs`                  | The package (CLI-S2)                                                                                                                                                                    |
| `apps/cli/PACKAGE_README.md`                  | The README npm shows                                                                                                                                                                    |
| `<app>/apps/cli/src/entry.ts`                 | Each app's `run` and `nodeIo`, all the suite imports of an app                                                                                                                          |
| `../packages/cli-kit/src/suite.ts`            | `SUITE`: name `liveworkspace`, env prefix `LIVEWORKSPACE`, npm name `liveworkspace`, version, OAuth client `liveworkspace-cli`                                                          |
| `../packages/cli-kit/src/product.ts`          | `CliProduct.home` (the suite's name and prefix), `suiteProduct(name, prefix)`, `envSetting` (the suite's variable, then the app's)                                                      |
| `../packages/cli-kit/src/paths.ts`            | Config in `<XDG_CONFIG_HOME>/liveworkspace`, caches in `<XDG_CACHE_HOME>/liveworkspace/<app>`                                                                                           |
| `../packages/cli-kit/src/config-file.ts`      | `[profiles.<name>]`: `host`, and `<app> = "…"` for one app's host (keys matching `^live[a-z]+$`)                                                                                        |
| `apps/mcp/src/oauth.ts`                       | The built-in client `liveworkspace-cli` beside each app's old `<app>-cli`                                                                                                               |
| `../.github/scripts/cli-release.mjs` (+ test) | The release (CLI-S3)                                                                                                                                                                    |
| `../.github/workflows/deploy-production.yml`  | The `cli` job: after `deploy`, `id-token: write`, npm 11.21.3, then the release script; a commit without the script or `apps/cli` publishes nothing                                     |

## Decisions

- **CLI-S1, the version.** `SUITE.version` is `__LIVEWORKSPACE_CLI_VERSION__` when the build defines it, else the
  source version `0.4.0` written in `suite.ts`; `apps/cli/src/main.test.ts` keeps that equal to `apps/cli/package.json`.
  Every app's `CLI_VERSION` and `NPM_PACKAGE` are the suite's.
- **CLI-S2, the build.** esbuild, one entry per command (`liveworkspace`, `livediagram`, `liveplanner`,
  `livedocuments`, `livedesign`, `liveknowledge`), `splitting: true` with `chunk-[hash].mjs` beside the entries, so a
  command loads only the app it runs. `CLI_RELEASE_VERSION` (x.y.z) overrides the version built in and written. The
  resvg wasm and the Inter fonts sit beside the chunks, where `nodeIo().readAsset` looks. `THIRD_PARTY_LICENSES` comes
  from the metafile and every app's embedded-works table, each work once. `dist/package.json` is named `liveworkspace`,
  with the six bins. The build is deterministic: the same source and version give the same bytes.
- **CLI-S3, the release.** `npm view`'s `latest` from the registry document; none: publish the source version (by hand
  only: in Actions it writes a summary and publishes nothing). Source above `latest`: publish the source version.
  Otherwise build at `latest`, `npm pack`, and compare every file's SHA-256 with `latest`'s tarball; any difference
  publishes `latest`'s next patch, built again at that version. In Actions `npm publish --access public --provenance`;
  `--dry-run` passes through. A summary line goes to `GITHUB_STEP_SUMMARY`.

## Measured (2026-12-04, M-series laptop, Node 22.23)

| What                                  | Value                                                    |
| ------------------------------------- | -------------------------------------------------------- |
| `liveworkspace --version`             | 47 ms (mean of 5)                                        |
| `livediagram tab --help`              | 124 ms; `@livediagram/cli` 0.3.0's single bundle: 134 ms |
| Package                               | 3.0 MB packed, 9.7 MB unpacked, 88 files                 |
| `@livediagram/cli` 0.3.0, for compare | 6.7 MB unpacked                                          |

## Testing

| What                                                             | Where                                               |
| ---------------------------------------------------------------- | --------------------------------------------------- |
| Routing, help, version, shared verbs, errors, lazy loads         | `apps/cli/src/main.test.ts` (100% coverage)         |
| The suite's identity, tokens, profiles, settings                 | `../packages/cli-kit/src/suite.test.ts`             |
| Each app over the suite's paths and client                       | each app's `apps/cli` suites (`testing/suites/*`)   |
| The release decision, file comparison, provenance, first publish | `../.github/scripts/cli-release.test.mjs`           |
| The OAuth client                                                 | `apps/mcp/src/oauth.test.ts`                        |
| The package packs                                                | CI's Build: `npm pack --dry-run` in `apps/cli/dist` |
