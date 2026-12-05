// Wrangler for the service keys (liveworkspace/docs/specs/001-platform-scope/blueprints/service-keys.md "Commands").
//
// Lists a Worker's secret names (`wrangler secret list`) and sets or deletes several in one update (`wrangler secret
// bulk`, the JSON piped on stdin, so no value is ever an argument). Every line wrangler prints is scrubbed of each value
// this run knows before it is shown, and in GitHub Actions each value is masked before it is used.

import { spawn } from 'node:child_process';
import { join } from 'node:path';

const SCRUBBED = '***';

/** `text` with every known value in it replaced. Values under 8 characters are never generated, so never scrubbed. */
export function scrub(text, values) {
  let out = text;
  for (const value of values) if (value && value.length >= 8) out = out.split(value).join(SCRUBBED);
  return out;
}

/** The wrangler command: $WRANGLER (a path), else the repository's own wrangler, run by this Node. */
export function wranglerCommand(root, override = process.env.WRANGLER) {
  if (override) return [override];
  return [process.execPath, join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js')];
}

/** Runs a command with `input` on stdin; answers its status and output. */
export function runProcess([file, ...first], args, { cwd, input = '', env = process.env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(file, [...first, ...args], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    child.on('error', (error) =>
      resolve({ status: 1, stdout, stderr: `${stderr}${error.message}` }),
    );
    child.on('close', (status) => resolve({ status: status ?? 1, stdout, stderr }));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Retry delays: 10 s, then 30 s; SERVICE_KEYS_RETRY_MS sets both (the tests' 0). */
export function retryDelays(override = process.env.SERVICE_KEYS_RETRY_MS) {
  const ms = override === undefined || override === '' ? null : Number(override);
  return ms === null || !Number.isFinite(ms) ? [10_000, 30_000] : [ms, ms];
}

/**
 * The secrets side of wrangler, for one environment. `run(args, input)` runs wrangler (the real one by default).
 * `known` holds every value this run has generated or read from the pasted file, for scrubbing.
 */
export function secretsClient({
  root,
  environment,
  dirOf,
  run,
  log = console.log,
  known = new Set(),
  delays = retryDelays(),
}) {
  const command = wranglerCommand(root);
  const exec = run ?? ((args, input) => runProcess(command, args, { cwd: root, input }));
  const target = (worker) => [
    '--config',
    join(dirOf(worker), 'wrangler.toml'),
    ...(environment === 'staging' ? ['--env', 'staging'] : []),
  ];
  const show = (text) => {
    const clean = scrub(text, known).trim();
    if (clean) log(clean);
  };

  async function attempt(label, once) {
    let last;
    for (let i = 0; i <= delays.length; i++) {
      if (i > 0) {
        log(`[service-keys] ${label}: retrying (${i} of ${delays.length})`);
        await sleep(delays[i - 1]);
      }
      last = await once();
      if (last.ok) return last;
    }
    return last;
  }

  return {
    known,
    /** A Worker's secret names. `exists` is false when wrangler can't find the Worker. */
    async list(worker) {
      const result = await attempt(`${worker} list`, async () => {
        const run = await exec(['secret', 'list', ...target(worker), '--format', 'json'], '');
        if (run.status === 0) {
          try {
            const names = JSON.parse(run.stdout.slice(run.stdout.indexOf('['))).map((s) => s.name);
            return { ok: true, exists: true, names: new Set(names) };
          } catch {
            return { ok: false, error: 'wrangler secret list answered something other than JSON' };
          }
        }
        if (/not found/i.test(`${run.stdout}\n${run.stderr}`))
          return { ok: true, exists: false, names: new Set() };
        show(run.stderr);
        return { ok: false, error: `wrangler secret list failed (${run.status})` };
      });
      if (!result.ok) throw new Error(`${worker}: ${result.error}`);
      return { exists: result.exists, names: result.names };
    },
    /** Sets each value (null deletes the name) in one update of the Worker. Answers whether it took. */
    async bulk(worker, values) {
      for (const value of Object.values(values)) if (value) known.add(value);
      const input = JSON.stringify(values);
      const result = await attempt(`${worker} update`, async () => {
        const run = await exec(['secret', 'bulk', ...target(worker)], input);
        show(run.stdout);
        show(run.stderr);
        return { ok: run.status === 0 };
      });
      return result.ok;
    },
  };
}

/** Masks a value in GitHub Actions' log before anything could print it. */
export function maskValue(
  value,
  {
    write = (line) => process.stdout.write(line),
    actions = process.env.GITHUB_ACTIONS === 'true',
  } = {},
) {
  if (!actions || !value) return;
  write(`::add-mask::${value}\n`);
}
