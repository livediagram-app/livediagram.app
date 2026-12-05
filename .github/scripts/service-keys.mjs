// The service keys command (liveworkspace/docs/specs/001-platform-scope/service-keys.md; its blueprint "Commands").
//
//   node .github/scripts/service-keys.mjs <check|top-up|install|rotate> --env <staging|production>
//                                         [--planned <json>] [--reask]
//   (from the root: corepack pnpm keys <command> --env <environment>)
//
// check    lists every Worker's secret names and reports what is missing; changes nothing.
// top-up   generates each internal secret no holder has and sets it on every holder (each deploy's plan job runs it).
// install  top-up, then the pasted secrets, asked for once and kept in .self-host/secrets.<environment>.json.
// rotate   gives every rotatable key a new value in three phases with no downtime.
//
// Internal values are generated here and piped to wrangler on stdin; none is written to a file or printed.

import { generateKeyPairSync, randomBytes } from 'node:crypto';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  NEXT_SUFFIX,
  SECRETS,
  SEND_NEXT_FLAG,
  WORKERS,
  rotates,
} from './service-keys-manifest.mjs';
import { maskValue, secretsClient } from './service-keys-wrangler.mjs';

export const ENVIRONMENTS = ['staging', 'production'];
const LIST_CONCURRENCY = 6;

// ---------- Generating ----------------------------------------------------------------------------------------------

const base64url = (buf) => Buffer.from(buf).toString('base64url');

/** A new value for each of a secret's holder names, by its format. Every holder of a shared key gets the same one. */
export function generate(secret) {
  const names = secret.holders.map((h) => h.name);
  const same = (value) => Object.fromEntries(names.map((n) => [n, value]));
  switch (secret.format) {
    case 'base64':
      return same(randomBytes(32).toString('base64'));
    case 'versioned':
      return same(`1:${randomBytes(32).toString('hex')}`);
    case 'grant-jwk': {
      const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
      const jwk = privateKey.export({ format: 'jwk' });
      return same(JSON.stringify({ ...jwk, kid: `grant-${randomBytes(4).toString('hex')}` }));
    }
    case 'vapid': {
      const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
      const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-65);
      return {
        VAPID_PUBLIC_KEY: base64url(raw),
        VAPID_PRIVATE_KEY: privateKey.export({ format: 'jwk' }).d,
      };
    }
    default:
      return same(randomBytes(32).toString('hex'));
  }
}

// ---------- Reading every Worker -------------------------------------------------------------------------------------

/** Each Worker's secret names, six wrangler processes at a time. */
export async function listAll(client, workers = Object.keys(WORKERS)) {
  const state = new Map();
  let next = 0;
  async function lane() {
    while (next < workers.length) {
      const worker = workers[next++];
      state.set(worker, await client.list(worker));
    }
  }
  await Promise.all(Array.from({ length: Math.min(LIST_CONCURRENCY, workers.length) }, lane));
  return state;
}

const has = (state, h) => state.get(h.worker)?.names.has(h.name) ?? false;
const label = (secret) =>
  `${secret.id} (${secret.holders.map((h) => `${h.worker} ${h.name}`).join(', ')})`;

/**
 * What a top-up does: for each internal secret no holder has, its holders' values. A secret some holders have is
 * `partial` (its value can't be read back: the Rotate action fixes it). A holder wrangler can't find is set only when
 * `planned` (the Workers this deploy ships) holds it, or always when `planned` is null (install).
 */
export function planTopUp(state, { planned = null, secrets = SECRETS } = {}) {
  const sets = new Map();
  const partial = [];
  const waiting = [];
  const filled = [];
  for (const secret of secrets) {
    if (secret.kind !== 'internal') continue;
    const present = secret.holders.filter((h) => has(state, h));
    if (present.length === secret.holders.length) continue;
    if (present.length > 0) {
      partial.push(secret);
      continue;
    }
    const absent = secret.holders.filter(
      (h) => !state.get(h.worker)?.exists && !(planned === null || planned.has(h.worker)),
    );
    if (absent.length > 0) {
      waiting.push(secret);
      continue;
    }
    const values = generate(secret);
    for (const h of secret.holders) {
      if (!sets.has(h.worker)) sets.set(h.worker, {});
      sets.get(h.worker)[h.name] = values[h.name];
    }
    filled.push(secret);
  }
  return { sets, partial, waiting, filled };
}

/** Sets each Worker's values in one update; answers the Workers that failed. */
async function applySets(client, sets, mask) {
  for (const values of sets.values()) for (const v of Object.values(values)) if (v) mask(v);
  const failed = [];
  for (const [worker, values] of sets)
    if (!(await client.bulk(worker, values))) failed.push(worker);
  return failed;
}

// ---------- Commands -------------------------------------------------------------------------------------------------

function report(log, { partial, waiting }) {
  for (const s of partial)
    log(
      `::warning title=Service key::${label(s)}: only some holders have it. Run Rotate service keys to give every holder a fresh value.`,
    );
  for (const s of waiting)
    log(
      `[service-keys] ${s.id}: a holder isn't deployed yet; its keys wait for the deploy that ships it.`,
    );
}

export async function check({ client, log }) {
  const state = await listAll(client);
  let missing = 0;
  for (const secret of SECRETS) {
    const lacking = secret.holders.filter((h) => !has(state, h));
    if (lacking.length === 0 || secret.kind === 'manual') continue;
    const where = lacking.map((h) => `${h.worker} ${h.name}`).join(', ');
    if (secret.kind === 'internal') {
      missing++;
      log(
        `missing internal ${secret.id}: ${where}${lacking.length < secret.holders.length ? ' (only some holders have it)' : ''}`,
      );
    } else log(`missing pasted ${secret.id}: ${where}`);
  }
  log(
    missing === 0
      ? 'Every internal key is set.'
      : `${missing} internal keys are missing: run keys top-up or install.`,
  );
  return missing === 0 ? 0 : 1;
}

export async function topUp({ client, log, mask, planned = null, summary }) {
  if (planned !== null && planned.size === 0) {
    log('[service-keys] nothing planned: no top-up.');
    return 0;
  }
  const state = await listAll(client);
  const plan = planTopUp(state, { planned });
  report(log, plan);
  const failed = await applySets(client, plan.sets, mask);
  for (const s of plan.filled) log(`[service-keys] set ${label(s)}`);
  if (plan.filled.length === 0) log('[service-keys] every internal key is set: nothing to do.');
  summary?.(
    `### Service keys\n\n${plan.filled.length ? plan.filled.map((s) => `- Set ${s.id}: ${s.holders.map((h) => `${h.worker} \`${h.name}\``).join(', ')}`).join('\n') : 'Every internal key was already set.'}\n${plan.partial.map((s) => `- Only some holders have ${s.id}: run Rotate service keys.`).join('\n')}\n`,
  );
  if (failed.length) {
    const pairs = plan.filled.filter((s) => s.holders.some((h) => failed.includes(h.worker)));
    log(
      `::error title=Service keys::Could not set secrets on ${failed.join(', ')}. Pairs now only partly set: ${pairs.map((s) => s.id).join(', ')}. Run Rotate service keys for this environment to fix them.`,
    );
    return 1;
  }
  return 0;
}

/** The pasted secrets' file: id to value ('' skipped). Readable by its owner alone. */
export function pastedFile(root, environment) {
  return join(root, '.self-host', `secrets.${environment}.json`);
}

export async function install({ client, log, mask, ask, root, environment, reask = false }) {
  const status = await topUp({ client, log, mask, planned: null });
  const file = pastedFile(root, environment);
  const stored = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const secret of SECRETS.filter((s) => s.kind === 'pasted')) {
    if (secret.id in stored && !(reask && stored[secret.id] === '')) continue;
    const [h] = secret.holders;
    stored[secret.id] = (
      await ask(`${h.name} for ${h.worker} (${secret.about}). Enter skips: `)
    ).trim();
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(stored, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
  const sets = new Map();
  for (const secret of SECRETS.filter((s) => s.kind === 'pasted')) {
    const value = stored[secret.id];
    if (!value) continue;
    client.known.add(value);
    for (const h of secret.holders) {
      if (!sets.has(h.worker)) sets.set(h.worker, {});
      sets.get(h.worker)[h.name] = value;
    }
  }
  const failed = await applySets(client, sets, mask);
  if (failed.length)
    log(
      `::error title=Service keys::Could not set pasted secrets on ${failed.join(', ')}; run install again.`,
    );
  log(`[service-keys] pasted secrets set on ${sets.size} Workers; kept in ${file}.`);
  return status || (failed.length ? 1 : 0);
}

// ---------- Rotation -------------------------------------------------------------------------------------------------

/**
 * The three phases, as one update per Worker each (blueprint "The phases"): `values` maps a secret id to its new value
 * (per holder name).
 */
export function rotationPhases(secrets, values) {
  const phases = [new Map(), new Map(), new Map()];
  const put = (phase, worker, name, value) => {
    if (!phases[phase].has(worker)) phases[phase].set(worker, {});
    phases[phase].get(worker)[name] = value;
  };
  for (const s of secrets)
    for (const h of s.holders) {
      const v = values[s.id][h.name];
      if (h.receives) put(0, h.worker, `${h.name}${NEXT_SUFFIX}`, v);
      if (h.sends && h.receives) put(1, h.worker, SEND_NEXT_FLAG, 'true');
      else if (h.sends) put(1, h.worker, h.name, v);
      if (h.receives) {
        put(2, h.worker, h.name, v);
        put(2, h.worker, `${h.name}${NEXT_SUFFIX}`, null);
      }
      if (h.sends && h.receives) put(2, h.worker, SEND_NEXT_FLAG, null);
    }
  return phases;
}

const PHASE_NAMES = ['Receivers learn the new key', 'Senders switch', 'Promote'];

/** Secrets the action never rotates, with why. */
export function skipped(secrets = SECRETS) {
  return secrets
    .filter((s) => !rotates(s))
    .map((s) => ({
      id: s.id,
      why:
        s.keep ??
        (s.kind === 'pasted' ? 'from outside: pasted at install' : 'a one-off set by hand'),
    }));
}

export async function rotate({ client, log, mask, summary }) {
  const state = await listAll(client);
  for (const [worker, { names }] of state) {
    const left = [...names].filter((n) => n.endsWith(NEXT_SUFFIX) || n === SEND_NEXT_FLAG);
    if (left.length)
      log(
        `::warning title=Service keys::${worker} still holds ${left.join(', ')} from a run that stopped; pairs whose senders had switched answer 401 until this run's phase 2 reaches them.`,
      );
  }
  const chosen = [];
  const notSet = [];
  for (const s of SECRETS.filter(rotates)) {
    const missingWorker = s.holders.some((h) => !state.get(h.worker)?.exists);
    if (missingWorker || !s.holders.some((h) => has(state, h))) notSet.push(s);
    else chosen.push(s);
  }
  const values = Object.fromEntries(chosen.map((s) => [s.id, generate(s)]));
  for (const v of Object.values(values)) for (const x of Object.values(v)) mask(x);
  const phases = rotationPhases(chosen, values);
  const lines = [`### Rotate service keys\n`];
  for (const [i, phase] of phases.entries()) {
    log(`[service-keys] phase ${i + 1}: ${PHASE_NAMES[i]} (${phase.size} Workers)`);
    lines.push(`- Phase ${i + 1}, ${PHASE_NAMES[i]}: ${[...phase.keys()].join(', ')}`);
    for (const [worker, update] of phase) {
      if (await client.bulk(worker, update)) continue;
      const midway = i === 0 ? [] : chosen.filter((s) => s.holders.some((h) => h.sends));
      const message = `Stopped in phase ${i + 1} at ${worker}. Everything still works. ${
        midway.length
          ? `A re-run answers 401 between these pairs until its phase 2 reaches them: ${midway.map((s) => s.id).join(', ')}.`
          : 'A re-run is safe.'
      }`;
      log(`::error title=Rotate service keys::${message}`);
      summary?.(`${lines.join('\n')}\n\n**${message}**\n`);
      return 1;
    }
  }
  log(`[service-keys] rotated ${chosen.length} keys.`);
  lines.push('', `Rotated ${chosen.length} keys.`, '', '**Skipped:**');
  for (const s of notSet)
    lines.push(`- ${s.id}: not set yet, or a holder isn't deployed (top-up sets it)`);
  for (const s of skipped()) lines.push(`- ${s.id}: ${s.why}`);
  for (const s of notSet) log(`[service-keys] skipped ${s.id}: not set yet`);
  summary?.(`${lines.join('\n')}\n`);
  return 0;
}

// ---------- The command ----------------------------------------------------------------------------------------------

/** Asks a question with what is typed hidden (a TTY), or reads a line (a pipe). */
export function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = rl._writeToOutput?.bind(rl);
    rl._writeToOutput = (s) => (s.includes(question) ? write?.(s) : undefined);
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

export async function main(argv = process.argv.slice(2), deps = {}) {
  // The checkout: SERVICE_KEYS_ROOT when this script runs from elsewhere (deploy.yml unpacks its scripts outside it).
  const root =
    deps.root ?? process.env.SERVICE_KEYS_ROOT ?? fileURLToPath(new URL('../..', import.meta.url));
  const log = deps.log ?? console.log;
  const [command] = argv;
  const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const environment = flag('--env');
  if (
    !['check', 'top-up', 'install', 'rotate'].includes(command) ||
    !ENVIRONMENTS.includes(environment)
  ) {
    log(
      'usage: service-keys.mjs <check|top-up|install|rotate> --env <staging|production> [--planned <json>] [--reask]',
    );
    return 2;
  }
  const client =
    deps.client ??
    secretsClient({ root, environment, dirOf: (w) => join(root, WORKERS[w]), log, run: deps.run });
  const mask = deps.mask ?? ((value) => maskValue(value));
  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  const summary =
    deps.summary ?? (summaryFile ? (text) => appendFileSync(summaryFile, text) : undefined);
  const plannedJson = flag('--planned');
  let planned = null;
  if (plannedJson !== undefined) {
    // The plan's deploy entries (ci-plan.mjs `deploys<tier>`), each with its folder.
    const dirs = JSON.parse(plannedJson).map((entry) => entry.dir.replace(/\/+$/, ''));
    const ships = (dir) => dirs.some((d) => d === dir || d.endsWith(`/${dir}`));
    planned = new Set(
      Object.entries(WORKERS)
        .filter(([, dir]) => ships(dir))
        .map(([id]) => id),
    );
  }
  try {
    if (command === 'check') return await check({ client, log });
    if (command === 'top-up') return await topUp({ client, log, mask, planned, summary });
    if (command === 'install')
      return await install({
        client,
        log,
        mask,
        ask: deps.ask ?? askHidden,
        root: deps.filesRoot ?? root,
        environment,
        reask: argv.includes('--reask'),
      });
    return await rotate({ client, log, mask, summary });
  } catch (error) {
    log(`::error title=Service keys::${error.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main();
}
