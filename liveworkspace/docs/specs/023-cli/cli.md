# One CLI

**Status: built.** One npm package, `liveworkspace` (the workspace package `@liveworkspace/cli`, in `apps/cli`), holds
every app's command line. Each app's commands, verbs
and help stay that app's ([livediagram CLI](../../../../livediagram/docs/specs/015-api/cli.md) and its siblings);
this spec owns what they share: the package, the entry, sign-in, the config, updates and publishing.

## Why one

- **One install, one sign-in.** One `lwt_` token already reaches every app, and the one MCP is one connection. Five
  packages meant five installs, five sign-ins and five update notices for the same account.
- **One release.** One version and one publish, so no app's CLI drifts behind the shared core.
- **Nothing to chase down later.** Only `@livediagram/cli` was ever published. The other four never are.

## Commands

| Command                                    | Runs                                                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| `liveworkspace <app> <words…>`             | That app's CLI with the rest of the words, exactly as its own spec says                                  |
| `livediagram <words…>`                     | `liveworkspace diagram <words…>`; likewise `liveplanner`, `livedocuments`, `livedesign`, `liveknowledge` |
| `liveworkspace --help`                     | The apps, one line each, and how to sign in                                                              |
| `liveworkspace --version`                  | The package's version                                                                                    |
| `liveworkspace auth login\|status\|logout` | Sign-in for every app at once (below)                                                                    |
| `liveworkspace skill install [--to <dir>]` | Every app's agent skill into that skills directory                                                       |

`<app>` is `diagram`, `plan`, `doc`, `design` or `knowledge`, the one MCP's kinds (`knowledgebase` and `kb` are
accepted for `knowledge`, `document` and `docs` for `doc`, `planner` for `plan`). An unknown app is a usage error
(exit 2) naming the five.

The package installs all six commands. The app-named ones are shortcuts, so every example in an app's help, guides
and skill (`livediagram tab view …`) runs unchanged.

## Sign-in

- **One token for every app.** `LIVEWORKSPACE_TOKEN` comes first; an app's own variable (`LIVEDIAGRAM_TOKEN`, …)
  is read after it, so existing CI keeps working.
- **One stored sign-in.** `auth login` from any app, or from `liveworkspace`, stores the token for every app. It signs
  in as the `liveworkspace-cli` OAuth client of the one MCP's authorization server
  ([One AI connection](../021-mcp/mcp.md)), whose token is named **liveworkspace CLI**. `liveworkspace auth` acts
  through livediagram's host; an app's `auth` through that app's.
- **Where it is kept.** The system's store under the service `liveworkspace`, else
  `~/.config/liveworkspace/credentials.json` at mode 0600. A sign-in kept by the old `livediagram` package is not
  read: the person signs in once more.

## Hosts and profiles

- Each app talks to its own site by default (`https://www.livediagram.app`, …).
- `--host` and the app's `<APP>_HOST` (`LIVEDIAGRAM_HOST`) point one app elsewhere.
- `~/.config/liveworkspace/config.toml` names profiles. A profile names each app's host by the app's name, and `host`
  for an app it does not name:

  ```toml
  [profiles.local]
  livediagram = "http://localhost:3101"
  liveplanner = "http://localhost:3201"
  ```

  `--profile`, `LIVEWORKSPACE_PROFILE` or the app's `<APP>_PROFILE` choose one. A profile that names no host for the
  app in use is a usage error naming the file.

## Shared settings

One config folder, `~/.config/liveworkspace/`, holds the credentials, `config.toml` (its `telemetry` setting
included) and `update.json`. `LIVEWORKSPACE_DEBUG`, `LIVEWORKSPACE_TELEMETRY` and `LIVEWORKSPACE_NO_UPDATE_CHECK`
apply to every app; each app's own names (`LIVEDIAGRAM_DEBUG`, …) keep working beside them.

## Updates

- The update check asks npm for `liveworkspace` and names `npm i -g liveworkspace`.
- An app's API may set a floor for writes (`cli.minVersion`); it is compared with the package's version. The package
  starts at 0.4.0, above every version `@livediagram/cli` published, so a floor set for the old package still means
  what it meant.

## Publishing

- **Deploy Production publishes it.** After the Workers are live, a job builds the package and compares it with what
  npm holds. Only a real change is published, so a deploy that touched no CLI code publishes nothing.
- **Versions.** A change is published as the next patch above npm's `latest`. A higher version in
  `apps/cli/package.json` (a minor or major step, made in a pull request) is published as written.
- **No secret.** npm trusted publishing: GitHub's OIDC proves the workflow, and each release carries npm provenance.
  The very first publish of a package cannot use it (npm configures it on a package that exists), so the owner
  publishes 0.4.0 once by hand with the same script, then turns on trusted publishing for this repository's
  `deploy-production.yml`.
- **The name.** Unscoped, so `npx liveworkspace …` runs the `liveworkspace` command: npx picks a package's command by
  the package's name, and a scoped name (`@liveworkspace/cli`) would match none of the six.
- **Old package.** `@livediagram/cli` is deprecated on npm with a message naming `liveworkspace`. Its versions
  stay installable. The old package and the new one both install a `livediagram` command, so a person uninstalls the
  old one first; the deprecation message says so.
