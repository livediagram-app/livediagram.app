# liveworkspace

The command line for [liveworkspace](https://www.liveworkspace.app): read, build, edit and discuss your diagrams,
plans, docs, designs and knowledgebases from a terminal, built first for coding agents and second for scripts.

```bash
npx liveworkspace --help
```

or install it, which gives you the `liveworkspace` command and each app's own:

```bash
npm install -g liveworkspace
liveworkspace --help
```

| App           | Command           | Same as                     |
| ------------- | ----------------- | --------------------------- |
| livediagram   | `livediagram …`   | `liveworkspace diagram …`   |
| liveplanner   | `liveplanner …`   | `liveworkspace plan …`      |
| livedocuments | `livedocuments …` | `liveworkspace doc …`       |
| livedesign    | `livedesign …`    | `liveworkspace design …`    |
| liveknowledge | `liveknowledge …` | `liveworkspace knowledge …` |

Coming from `@livediagram/cli`? Run `npm uninstall -g @livediagram/cli` first: both install a `livediagram` command.

## Sign in

Sign in once, for every app, through your browser, or with a device code on a machine without one:

```bash
liveworkspace auth login            # opens a sign-in page
liveworkspace auth login --device   # prints a page and a code to enter on any device
```

Either creates an API token named **liveworkspace CLI**, with an optional **Read-only access** switch. For CI and
agents, create a token on [liveworkspace.app](https://www.liveworkspace.app/explorer?settings=tokens) or in any app's
Settings › API Tokens (up to 20 at a time, each optionally read-only), then either set it:

```bash
export LIVEWORKSPACE_TOKEN=lwt_...
```

or store it for this machine:

```bash
printf %s "$TOKEN" | liveworkspace auth login --with-token
```

The CLI never prompts when its input or output is not a terminal, so it is safe in pipes and CI. Another server for
an app, such as local development, is reached with `--host https://…` or that app's variable (`LIVEDIAGRAM_HOST`).

## Start

```bash
livediagram document ls auth            # find a diagram
livediagram tab view "Auth flow"        # its first tab, as an outline
liveplanner item ls "Roadmap"           # a plan's cards
liveknowledge search "Team wiki" "how do we deploy"
livediagram guide edit                  # how edit operations read
```

Every write is one changeset, checked against what you last read, and prints how to revert it.
`liveworkspace skill install --to ~/.claude/skills` gives a coding agent every app's skill.

## Privacy

The CLI counts which commands succeed (the command's name only: never arguments, documents or hosts) and sends the
count to the app it talks to. Turn it off with `liveworkspace telemetry off`, `LIVEWORKSPACE_TELEMETRY=0` or
`DO_NOT_TRACK=1`.

MIT licensed. The notices of bundled packages are in `THIRD_PARTY_LICENSES`.
