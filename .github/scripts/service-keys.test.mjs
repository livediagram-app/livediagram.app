// The service keys command against a fake wrangler (liveworkspace/docs/specs/001-platform-scope/blueprints/service-keys.md
// "Testing"): install, top-up and check in process, and a real child process for the no-value-in-any-log test.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SECRETS, WORKERS } from './service-keys-manifest.mjs';
import { generate, main, pastedFile } from './service-keys.mjs';
import { fakeAccount } from './service-keys-fake.mjs';
import { scrub } from './service-keys-wrangler.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const configOf = (worker) => join(ROOT, WORKERS[worker], 'wrangler.toml');
process.env.SERVICE_KEYS_RETRY_MS = '0';
const temp = mkdtempSync(join(tmpdir(), 'service-keys-'));
after(() => rmSync(temp, { recursive: true, force: true }));

const INTERNAL = SECRETS.filter((s) => s.kind === 'internal');
const PASTED = SECRETS.filter((s) => s.kind === 'pasted');

/** Every Worker deployed, with no secrets (or `skip` absent). */
function emptyAccount(skip = []) {
  return fakeAccount(
    Object.fromEntries(
      Object.keys(WORKERS)
        .filter((w) => !skip.includes(w))
        .map((w) => [configOf(w), {}]),
    ),
  );
}

async function runMain(account, argv, extra = {}) {
  const lines = [];
  const status = await main(argv, {
    root: ROOT,
    filesRoot: extra.root ?? temp,
    log: (line) => lines.push(line),
    mask: () => {},
    ask: extra.ask ?? (async () => ''),
    run: async (args, input) => account.run(args, input, extra.fake),
    ...extra.deps,
  });
  return { status, out: lines.join('\n') };
}

describe('generate', () => {
  it('gives every holder of a shared key the same value, in its format', () => {
    for (const secret of INTERNAL) {
      const values = generate(secret);
      assert.deepEqual(
        Object.keys(values).sort(),
        [...new Set(secret.holders.map((h) => h.name))].sort(),
        secret.id,
      );
      if (secret.format !== 'vapid')
        assert.equal(new Set(Object.values(values)).size, 1, secret.id);
    }
    const byFormat = (format) => generate(INTERNAL.find((s) => s.format === format));
    assert.match(Object.values(byFormat('hex'))[0], /^[0-9a-f]{64}$/);
    assert.equal(Buffer.from(Object.values(byFormat('base64'))[0], 'base64').length, 32);
    assert.match(Object.values(byFormat('versioned'))[0], /^1:[0-9a-f]{64}$/);
    const jwk = JSON.parse(Object.values(byFormat('grant-jwk'))[0]);
    assert.equal(jwk.crv, 'P-256');
    assert.ok(jwk.d && jwk.kid);
    const vapid = byFormat('vapid');
    assert.equal(Buffer.from(vapid.VAPID_PUBLIC_KEY, 'base64url').length, 65);
    assert.equal(Buffer.from(vapid.VAPID_PRIVATE_KEY, 'base64url').length, 32);
  });

  it('never answers the same value twice', () => {
    const secret = INTERNAL[0];
    assert.notDeepEqual(generate(secret), generate(secret));
  });
});

describe('install', () => {
  it('sets each internal secret once on exactly its holders, and the pasted ones from the answers', async () => {
    const account = emptyAccount();
    const asked = [];
    const { status } = await runMain(account, ['install', '--env', 'staging'], {
      ask: async (q) => {
        asked.push(q);
        return asked.length === 1 ? 'pasted-value-one' : '';
      },
    });
    assert.equal(status, 0);
    assert.equal(asked.length, PASTED.length);
    for (const secret of INTERNAL) {
      const values = secret.holders.map((h) => account.workers.get(configOf(h.worker))[h.name]);
      assert.ok(values.every(Boolean), secret.id);
      if (secret.format !== 'vapid') assert.equal(new Set(values).size, 1, secret.id);
    }
    const expected = new Map();
    for (const s of [...INTERNAL, PASTED[0]])
      for (const h of s.holders)
        expected.set(h.worker, [...(expected.get(h.worker) ?? []), h.name]);
    for (const worker of Object.keys(WORKERS))
      assert.deepEqual(
        Object.keys(account.workers.get(configOf(worker))).sort(),
        (expected.get(worker) ?? []).sort(),
        worker,
      );
    const [h] = PASTED[0].holders;
    assert.equal(account.workers.get(configOf(h.worker))[h.name], 'pasted-value-one');
  });

  it('keeps the pasted answers in a file only its owner reads, and asks again only with --reask', async () => {
    const root = mkdtempSync(join(temp, 'install-'));
    const account = emptyAccount();
    let asked = 0;
    const ask = async () => (++asked === 1 ? 'kept-pasted-value' : '');
    await runMain(account, ['install', '--env', 'production'], { root, ask });
    const file = pastedFile(root, 'production');
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.equal(JSON.parse(readFileSync(file, 'utf8'))[PASTED[0].id], 'kept-pasted-value');
    const before = asked;
    await runMain(account, ['install', '--env', 'production'], { root, ask });
    assert.equal(asked, before, 'a second install asks nothing');
    await runMain(account, ['install', '--env', 'production', '--reask'], { root, ask });
    assert.equal(asked, before + PASTED.length - 1, '--reask asks the skipped ones');
  });
});

describe('top-up', () => {
  it('leaves present secrets alone and fills a missing pair on both holders', async () => {
    const account = emptyAccount();
    await runMain(account, ['top-up', '--env', 'staging']);
    const pair = INTERNAL.find((s) => s.id === 'index-livediagram');
    const keep = INTERNAL.find((s) => s.id === 'merge');
    const held = (s) => s.holders.map((h) => account.workers.get(configOf(h.worker))[h.name]);
    const kept = held(keep);
    for (const h of pair.holders) delete account.workers.get(configOf(h.worker))[h.name];
    const { status, out } = await runMain(account, ['top-up', '--env', 'staging']);
    assert.equal(status, 0);
    assert.deepEqual(held(keep), kept);
    const filled = held(pair);
    assert.ok(filled[0] && filled[0] === filled[1]);
    assert.match(out, /set index-livediagram/);
  });

  it('names a pair only some holders have, and leaves it for the Rotate action', async () => {
    const account = emptyAccount();
    await runMain(account, ['top-up', '--env', 'staging']);
    const pair = INTERNAL.find((s) => s.id === 'media-to-index');
    const [first, second] = pair.holders;
    delete account.workers.get(configOf(first.worker))[first.name];
    const left = account.workers.get(configOf(second.worker))[second.name];
    const { status, out } = await runMain(account, ['top-up', '--env', 'staging']);
    assert.equal(status, 0);
    assert.match(out, /::warning title=Service key::media-to-index .*Rotate service keys/);
    assert.equal(account.workers.get(configOf(first.worker))[first.name], undefined);
    assert.equal(account.workers.get(configOf(second.worker))[second.name], left);
  });

  it("skips a Worker that doesn't exist unless the deploy ships it", async () => {
    const plannedOf = (dirs) => JSON.stringify(dirs.map((dir) => ({ dir })));
    const account = emptyAccount(['livehuddle-api']);
    const elsewhere = await runMain(account, [
      'top-up',
      '--env',
      'staging',
      '--planned',
      plannedOf([WORKERS.index]),
    ]);
    assert.equal(elsewhere.status, 0);
    assert.equal(account.workers.has(configOf('livehuddle-api')), false);
    assert.match(elsewhere.out, /index-livehuddle: a holder isn't deployed yet/);
    assert.equal(account.workers.get(configOf('index')).INDEX_KEY_LIVEHUDDLE, undefined);
    const shipped = await runMain(account, [
      'top-up',
      '--env',
      'staging',
      '--planned',
      plannedOf([WORKERS['livehuddle-api']]),
    ]);
    assert.equal(shipped.status, 0);
    const api = account.workers.get(configOf('livehuddle-api'));
    assert.ok(api.INDEX_KEY);
    assert.equal(api.INDEX_KEY, account.workers.get(configOf('index')).INDEX_KEY_LIVEHUDDLE);
  });

  it('does nothing when nothing is planned', async () => {
    const account = emptyAccount();
    let calls = 0;
    const { status } = await runMain(account, ['top-up', '--env', 'staging', '--planned', '[]'], {
      fake: { fail: () => (calls++, false) },
    });
    assert.equal(status, 0);
    assert.equal(calls, 0);
  });

  it('fails, naming the pairs now partly set, when a Worker refuses', async () => {
    const account = emptyAccount();
    const { status, out } = await runMain(account, ['top-up', '--env', 'staging'], {
      fake: { fail: (args, _input, config) => args[1] === 'bulk' && config === configOf('drive') },
    });
    assert.equal(status, 1);
    assert.match(
      out,
      /::error title=Service keys::Could not set secrets on drive\..*drive-livediagram/,
    );
  });
});

describe('check', () => {
  it('reports the missing internal keys and changes nothing', async () => {
    const account = emptyAccount();
    const missing = await runMain(account, ['check', '--env', 'staging']);
    assert.equal(missing.status, 1);
    assert.match(missing.out, /missing internal index-livediagram/);
    assert.ok([...account.workers.values()].every((held) => Object.keys(held).length === 0));
    await runMain(account, ['top-up', '--env', 'staging']);
    const full = await runMain(account, ['check', '--env', 'staging']);
    assert.equal(full.status, 0);
    assert.match(full.out, /Every internal key is set\./);
  });

  it('answers usage for an unknown command or environment', async () => {
    assert.equal((await runMain(emptyAccount(), ['wipe', '--env', 'staging'])).status, 2);
    assert.equal((await runMain(emptyAccount(), ['check', '--env', 'dev'])).status, 2);
  });
});

describe('scrub', () => {
  it('hides every known value of 8 characters or more', () => {
    assert.equal(scrub('a secret-value-1 and secret-value-1', ['secret-value-1']), 'a *** and ***');
    assert.equal(scrub('short', ['short']), 'short');
  });
});

describe('no value in any log', () => {
  it('prints none of the values a real wrangler process was sent, even when wrangler echoes them', () => {
    // The command runs with this folder as its checkout: the fake keys Workers by config path, and install reads
    // every pasted answer from its file here, so it asks nothing.
    const root = mkdtempSync(join(temp, 'leak-'));
    const state = join(root, 'account.json');
    const config = (w) => join(root, WORKERS[w], 'wrangler.toml');
    writeFileSync(
      state,
      JSON.stringify(Object.fromEntries(Object.keys(WORKERS).map((w) => [config(w), {}]))),
    );
    mkdirSync(join(root, '.self-host'));
    writeFileSync(
      pastedFile(root, 'staging'),
      JSON.stringify(
        Object.fromEntries(PASTED.map((p) => [p.id, randomBytes(16).toString('hex')])),
      ),
    );
    const fake = join(root, 'wrangler');
    writeFileSync(
      fake,
      `#!/usr/bin/env node
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fakeAccount } from ${JSON.stringify(new URL('./service-keys-fake.mjs', import.meta.url).href)};
const file = process.env.FAKE_WRANGLER_STATE;
const account = fakeAccount(JSON.parse(readFileSync(file, 'utf8')));
const input = process.argv[3] === 'bulk' ? readFileSync(0, 'utf8') : '';
const result = account.run(process.argv.slice(2), input, { echo: true });
if (process.argv[3] === 'bulk') {
  writeFileSync(file, JSON.stringify(Object.fromEntries(account.workers)));
  appendFileSync(\`\${file}.sent\`, \`\${input}\\n\`);
}
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exit(result.status);
`,
    );
    chmodSync(fake, 0o755);
    const env = {
      ...process.env,
      WRANGLER: fake,
      FAKE_WRANGLER_STATE: state,
      GITHUB_ACTIONS: 'true',
      GITHUB_STEP_SUMMARY: join(root, 'summary.md'),
      SERVICE_KEYS_RETRY_MS: '0',
      SERVICE_KEYS_ROOT: root,
    };
    const script = fileURLToPath(new URL('./service-keys.mjs', import.meta.url));
    const seen = [];
    for (const command of ['install', 'top-up', 'rotate']) {
      const run = spawnSync(process.execPath, [script, command, '--env', 'staging'], {
        cwd: ROOT,
        env,
        encoding: 'utf8',
        input: '',
      });
      assert.equal(run.status, 0, run.stdout + run.stderr);
      seen.push(run.stdout, run.stderr);
    }
    seen.push(readFileSync(join(root, 'summary.md'), 'utf8'));
    // Every value any wrangler process was sent, the ones a rotation replaced included.
    const values = [
      ...new Set(
        readFileSync(`${state}.sent`, 'utf8')
          .trim()
          .split('\n')
          .flatMap((line) => Object.values(JSON.parse(line)))
          .filter((v) => v !== null && v !== 'true'),
      ),
    ];
    assert.ok(values.length > 100);
    for (const value of Object.values(
      JSON.parse(readFileSync(pastedFile(root, 'staging'), 'utf8')),
    ))
      assert.ok(values.includes(value), 'every pasted value was set');
    const printed = seen
      .join('\n')
      .split('\n')
      .filter((line) => !line.startsWith('::add-mask::'))
      .join('\n');
    assert.match(printed, /received .*\*\*\*/, 'the echo was scrubbed, not absent');
    for (const value of values) assert.ok(!printed.includes(value), 'a value reached the log');
    const masks = seen
      .join('\n')
      .split('\n')
      .filter((line) => line.startsWith('::add-mask::'));
    for (const value of values)
      assert.ok(masks.includes(`::add-mask::${value}`), 'every value is masked');
  });
});
