// The Rotate service keys action against a fake wrangler (liveworkspace/docs/specs/001-platform-scope/blueprints/
// service-keys.md "Testing"): after every single Worker update of every phase, each sender's key is one every receiver
// of that pair accepts, so no call between services is refused while a rotation runs.

import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import {
  NEXT_SUFFIX,
  SECRETS,
  SEND_NEXT_FLAG,
  WORKERS,
  rotates,
} from './service-keys-manifest.mjs';
import { main, rotationPhases, skipped } from './service-keys.mjs';
import { fakeAccount } from './service-keys-fake.mjs';

process.env.SERVICE_KEYS_RETRY_MS = '0';
const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const configOf = (worker) => join(ROOT, WORKERS[worker], 'wrangler.toml');
const ROTATING = SECRETS.filter(rotates);

/** What a Worker sends for `name`: its env through the wrapper's rule (packages/api-kit/src/service-keys.ts). */
function sent(held, name) {
  const next = held[`${name}${NEXT_SUFFIX}`];
  return held[SEND_NEXT_FLAG] === 'true' && next ? next : held[name];
}

/** What a Worker accepts for `name`: the key and its _NEXT. */
const accepted = (held, name) => [held[name], held[`${name}${NEXT_SUFFIX}`]].filter(Boolean);

/** Every pair whose sender's key a receiver would refuse now. */
function refusals(account) {
  const out = [];
  for (const secret of ROTATING)
    for (const from of secret.holders.filter((h) => h.sends))
      for (const to of secret.holders.filter((h) => h.receives && h.worker !== from.worker)) {
        const key = sent(account.workers.get(configOf(from.worker)), from.name);
        if (!accepted(account.workers.get(configOf(to.worker)), to.name).includes(key))
          out.push(`${secret.id}: ${from.worker} to ${to.worker}`);
      }
  return out;
}

/** Every Worker holding each internal secret at one value. */
async function setUp() {
  const account = fakeAccount(
    Object.fromEntries(Object.keys(WORKERS).map((w) => [configOf(w), {}])),
  );
  const status = await main(['top-up', '--env', 'production'], {
    root: ROOT,
    log: () => {},
    mask: () => {},
    run: async (args, input) => account.run(args, input),
  });
  assert.equal(status, 0);
  assert.deepEqual(refusals(account), []);
  return account;
}

const snapshot = (account) => JSON.parse(JSON.stringify(Object.fromEntries(account.workers)));

describe('rotate', () => {
  it('never refuses a call between services, after any single Worker update of any phase', async () => {
    const account = await setUp();
    const before = snapshot(account);
    let updates = 0;
    const lines = [];
    let summary = '';
    const status = await main(['rotate', '--env', 'production'], {
      root: ROOT,
      log: (line) => lines.push(line),
      mask: () => {},
      summary: (text) => (summary += text),
      run: async (args, input) => {
        const result = account.run(args, input);
        if (args[1] === 'bulk') {
          updates++;
          assert.deepEqual(refusals(account), [], `after update ${updates} (${args.join(' ')})`);
        }
        return result;
      },
    });
    assert.equal(status, 0, lines.join('\n'));
    const after = snapshot(account);
    // Every rotatable key changed on every holder, with no _NEXT or flag left behind; the kept ones are untouched.
    for (const secret of SECRETS.filter((s) => s.kind === 'internal'))
      for (const h of secret.holders) {
        const [was, now] = [before[configOf(h.worker)][h.name], after[configOf(h.worker)][h.name]];
        if (rotates(secret)) assert.notEqual(now, was, `${secret.id} ${h.worker}`);
        else assert.equal(now, was, `${secret.id} ${h.worker}`);
      }
    for (const held of Object.values(after))
      assert.ok(!Object.keys(held).some((n) => n.endsWith(NEXT_SUFFIX) || n === SEND_NEXT_FLAG));
    // Three phases, one update per Worker each.
    const phases = rotationPhases(ROTATING, Object.fromEntries(ROTATING.map((s) => [s.id, {}])));
    assert.equal(
      updates,
      phases.reduce((n, phase) => n + phase.size, 0),
    );
    for (const { id, why } of skipped()) assert.ok(summary.includes(`${id}: ${why}`), id);
  });

  it('stops in phase 2 naming the Worker and the pairs mid-rotation, with every call still accepted', async () => {
    const account = await setUp();
    const lines = [];
    const status = await main(['rotate', '--env', 'production'], {
      root: ROOT,
      log: (line) => lines.push(line),
      mask: () => {},
      run: async (args, input) =>
        account.run(args, input, {
          fail: (a, i, config) =>
            a[1] === 'bulk' && config === configOf('index') && i.includes(SEND_NEXT_FLAG),
        }),
    });
    assert.equal(status, 1);
    const out = lines.join('\n');
    assert.match(
      out,
      /::error title=Rotate service keys::Stopped in phase 2 at index\. Everything still works\./,
    );
    assert.match(out, /index-livediagram/);
    assert.deepEqual(refusals(account), []);
  });

  it('warns about a stopped run before starting, and a re-run finishes the rotation', async () => {
    const account = await setUp();
    const failing = { on: true };
    const run = async (args, input) =>
      account.run(args, input, {
        fail: (a, i, config) =>
          failing.on && a[1] === 'bulk' && config === configOf('media') && i.includes('null'),
      });
    assert.equal(
      await main(['rotate', '--env', 'production'], {
        root: ROOT,
        log: () => {},
        mask: () => {},
        run,
      }),
      1,
    );
    failing.on = false;
    const lines = [];
    const status = await main(['rotate', '--env', 'production'], {
      root: ROOT,
      log: (line) => lines.push(line),
      mask: () => {},
      run,
    });
    assert.equal(status, 0);
    assert.match(lines.join('\n'), /::warning title=Service keys::media still holds .*_NEXT/);
    assert.deepEqual(refusals(account), []);
  });

  it('names every secret it never rotates, with why', () => {
    const ids = skipped().map((s) => s.id);
    for (const s of SECRETS.filter((x) => !rotates(x))) assert.ok(ids.includes(s.id), s.id);
    for (const id of [
      'better-auth',
      'vapid',
      'accounts-ai-key-secret',
      'webhook-key',
      'grant-signing-key',
    ])
      assert.ok(ids.includes(id), id);
    assert.ok(skipped().every((s) => s.why));
  });
});
