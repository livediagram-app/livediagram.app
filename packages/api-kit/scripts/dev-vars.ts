// A Worker's local `.dev.vars`, made from its `.dev.vars.example` when there is none
// (liveworkspace/docs/specs/003-accounts/sign-in.md "Local clients"), so a fresh checkout or worktree runs with no manual
// steps. An existing `.dev.vars` keeps every line it has: it may hold secrets nobody can get back, so the copy is an
// exclusive create, which can't overwrite one even when two dev servers start at once. Keys the example gained since are
// appended (a new app's index key, say), never one the file already names, even in a comment. Run from a Worker's
// `dev` script:
//
//   node ../../../packages/api-kit/scripts/dev-vars.ts                       # copy when missing
//   node ../../../packages/api-kit/scripts/dev-vars.ts --after <file>        # ...but only once <file> exists
//
// `--after` holds an app's api back until the checkout's accounts Worker has its own `.dev.vars`: an api that names an
// accounts Worker sends every guest there, so it waits for the liveworkspace stack rather than break the editor run alone.
import { appendFileSync, constants, copyFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type DevVarsOutcome = 'created' | 'kept' | 'no-example' | 'waiting' | { added: string[] };

// A `KEY=value` line on one line (no quote left open), and its key.
const SET = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/;
// A key a file names at all: set, or written in a comment (`# KEY=…`), which turns it off on purpose.
const NAMED = /^\s*#?\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;
const singleLine = (value: string): boolean => {
  const v = value.trim();
  const quote = v[0];
  return !(quote === '"' || quote === "'") || (v.length > 1 && v.endsWith(quote));
};

/** The example's lines whose keys `existing` never names, in the example's order. */
export function missingLines(example: string, existing: string): string[] {
  const named = new Set<string>();
  for (const line of existing.split('\n')) {
    const m = NAMED.exec(line);
    if (m) named.add(m[1]!);
  }
  const out: string[] = [];
  for (const line of example.split('\n')) {
    const m = SET.exec(line);
    if (!m || named.has(m[1]!) || !singleLine(m[2]!)) continue;
    named.add(m[1]!);
    out.push(line.trim());
  }
  return out;
}

// Appends what the example gained to an existing `.dev.vars`: nothing in it changes.
function addMissing(target: string, example: string): DevVarsOutcome {
  if (!existsSync(example)) return 'kept';
  const existing = readFileSync(target, 'utf8');
  const lines = missingLines(readFileSync(example, 'utf8'), existing);
  if (lines.length === 0) return 'kept';
  const gap = existing === '' || existing.endsWith('\n') ? '' : '\n';
  appendFileSync(
    target,
    `${gap}# Added from .dev.vars.example by packages/api-kit/scripts/dev-vars.ts\n${lines.join('\n')}\n`,
  );
  return { added: lines.map((l) => SET.exec(l)![1]!) };
}

export function ensureDevVars(dir: string, after?: string): DevVarsOutcome {
  const target = path.join(dir, '.dev.vars');
  const example = path.join(dir, '.dev.vars.example');
  if (existsSync(target)) return addMissing(target, example);
  if (!existsSync(example)) return 'no-example';
  if (after && !existsSync(path.resolve(dir, after))) return 'waiting';
  try {
    copyFileSync(example, target, constants.COPYFILE_EXCL);
    return 'created';
  } catch (error) {
    // Another process made it between the check and the copy: theirs stands.
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return 'kept';
    throw error;
  }
}

// What a dev server's log says, or nothing when there is nothing to say.
export function describe(outcome: DevVarsOutcome, after?: string): string | null {
  if (outcome === 'created')
    return '[dev-vars] made .dev.vars from .dev.vars.example (local values only)';
  if (typeof outcome === 'object')
    return `[dev-vars] added to .dev.vars from .dev.vars.example: ${outcome.added.join(', ')}`;
  if (outcome === 'waiting') {
    return `[dev-vars] no .dev.vars yet: running without the local accounts Worker. Start \`corepack pnpm dev:workspace\` (it makes ${after}), then restart this to sign in.`;
  }
  return null;
}

export function main(argv: string[], cwd: string, log: (line: string) => void): void {
  const at = argv.indexOf('--after');
  const after = at === -1 ? undefined : argv[at + 1];
  const line = describe(ensureDevVars(cwd, after), after);
  if (line) log(line);
}

// Typed here: this package's types are the Workers', whose `process` is not node's.
const { argv, cwd } = (globalThis as unknown as { process: { argv: string[]; cwd: () => string } })
  .process;
if (argv[1] && path.resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  main(argv.slice(2), cwd(), console.log);
}
