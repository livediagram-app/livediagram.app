// The one CLI's own words (docs/specs/023-cli/cli.md "Commands"): `liveworkspace <app> …` runs that app's CLI with the
// rest of the words; `--help`, `--version`, and `auth`, `skill` and `telemetry` for every app at once, it answers
// itself. An app's own command (`livediagram …`) is `liveworkspace diagram …`.

import { CliError, formatError } from '@liveworkspace/cli-kit/cli-error';
import { didYouMean } from '@liveworkspace/cli-kit/did-you-mean';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { APPS, appOf, type AppEntry, type AppSpec } from './apps';

export type SuiteDeps = {
  // The suite's own output (help, version, errors).
  io: CliIo;
  // The io an app's CLI runs on: its own nodeIo for real, a fake in tests.
  appIo: (entry: AppEntry) => CliIo;
  apps?: readonly AppSpec[];
};

const HELP_WORDS = new Set(['--help', '-h', 'help']);

// `auth` signs in for every app through livediagram's host; `telemetry` writes the one config.toml every app reads.
const SHARED_THROUGH_DIAGRAM = new Set(['auth', 'telemetry']);

export function topHelp(apps: readonly AppSpec[] = APPS): string {
  const width = Math.max(...apps.map((app) => app.id.length)) + 2;
  const cmdWidth = Math.max(...apps.map((app) => app.command.length)) + 2;
  const start: [string, string][] = [
    [`${SUITE.name} auth login`, 'sign in once, for every app'],
    [`${SUITE.name} diagram --help`, "one app's commands"],
    [`${SUITE.name} skill install --to ~/.claude/skills`, "every app's agent skill"],
    [`${SUITE.envPrefix}_TOKEN=lwt_…`, 'a token for CI and agents'],
  ];
  const startWidth = Math.max(...start.map(([line]) => line.length)) + 2;
  return [
    `${SUITE.name} ${SUITE.version}: every liveworkspace app from the terminal.`,
    '',
    `usage: ${SUITE.name} <app> <command…>, or the app's own command: livediagram <command…>`,
    '',
    'apps:',
    ...apps.map((app) => `  ${app.id.padEnd(width)}${app.command.padEnd(cmdWidth)}${app.summary}`),
    '',
    'start:',
    ...start.map(([line, what]) => `  ${line.padEnd(startWidth)}${what}`),
    '',
  ].join('\n');
}

async function runApp(app: AppSpec, words: string[], deps: SuiteDeps): Promise<number> {
  const entry = await app.load();
  return entry.run(words, deps.appIo(entry) as never);
}

// Each app in turn, the first failure's code.
async function runEvery(words: string[], deps: SuiteDeps, apps: readonly AppSpec[]) {
  let code = 0;
  for (const app of apps) {
    const exit = await runApp(app, words, deps);
    if (code === 0) code = exit;
  }
  return code;
}

export async function runSuite(argv: readonly string[], deps: SuiteDeps): Promise<number> {
  const apps = deps.apps ?? APPS;
  const [first, ...rest] = argv;
  const json = argv.includes('--json');
  try {
    if (first === undefined || HELP_WORDS.has(first)) {
      deps.io.stdout(topHelp(apps));
      return EXIT.done;
    }
    if (first === '--version' || first === '-V') {
      deps.io.stdout(`${SUITE.version}\n`);
      return EXIT.done;
    }
    const app = appOf(first, apps);
    if (app) return await runApp(app, rest, deps);
    if (SHARED_THROUGH_DIAGRAM.has(first)) return await runApp(apps[0]!, [...argv], deps);
    if (first === 'skill') return await runEvery([...argv], deps, apps);
    const ids = apps.map((a) => a.id);
    const near = didYouMean(first, ids);
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `${first} is not an app; the apps are ${ids.join(', ')}`,
      hint: near
        ? `${SUITE.name} ${near} ${rest.join(' ')}`.trim()
        : `${SUITE.name} diagram ${argv.join(' ')}`,
    });
  } catch (err) {
    if (!(err instanceof CliError)) throw err;
    deps.io.stderr(formatError(err.failure, json));
    return err.failure.exit;
  }
}
