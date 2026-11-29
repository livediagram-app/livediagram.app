// Helpers for the real captures (docs/specs/019-marketing/marketing-site.md "Real captures"): open a template Space on
// a local stack, share it with a Participant pass, read its elements, and walk seeded teammates in over the room's own
// connection, as a visitor on the pass (the way a guest joins). Never point ROUTER_URL at production.
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright is the editor's (its end-to-end tests); the marketing app does not depend on it.
const require = createRequire(new URL('../../../editor/package.json', import.meta.url));
export const { chromium } = require('@playwright/test');

/** The local router the captures are taken from, and where the PNGs go. */
export const R = process.env.ROUTER_URL ?? 'http://localhost:3601';
export const OUT = process.env.CAPTURE_OUT ?? new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
export const shotPath = (name) => `${OUT}/${name}.png`;

let browser;
export async function ctx({ dark = false } = {}) {
  browser ??= await chromium.launch();
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: dark ? 'dark' : 'light',
    // No weather (rain streaks read as noise in a still) and a midday clock, so the Space is in its Day look.
    reducedMotion: 'reduce',
    timezoneId: process.env.CAPTURE_TZ ?? 'Asia/Shanghai',
  });
  return c.newPage();
}
export const closeAll = () => browser?.close();

/** Open a new Space from a template, recording the saves so its elements can be read back. */
export async function openSpace(tpl, opts = {}) {
  const p = await ctx(opts);
  const posts = [];
  p.on('request', (r) => {
    if (r.method() !== 'GET' && /\/api\/documents/.test(r.url())) {
      const d = r.postData();
      if (d && d.includes('"elements"')) posts.push(d);
    }
  });
  await p.goto(`${R}/new?template=${tpl}`, { timeout: 300000 });
  await p.locator('[data-canvas-a11y-root]').waitFor({ timeout: 300000 });
  await p.addStyleTag({ content: 'nextjs-portal{display:none!important}' }).catch(() => {});
  await p.waitForTimeout(2500);
  if (!opts.keepWelcome)
    await p
      .getByRole('button', { name: "I'll Explore" })
      .click()
      .catch(() => {});
  await p.waitForTimeout(800);
  return { p, posts };
}

/** Share the open Space with a Participant pass, for the seeded teammates to join on. */
export async function shareSpace(p) {
  await p.getByRole('button', { name: /^Share, / }).click();
  await p.waitForTimeout(1200);
  const sync = p.getByRole('button', { name: 'Sync Space' });
  if (await sync.count()) {
    await sync.click();
    await p.waitForTimeout(6000);
  }
  await p.getByRole('button', { name: 'Create Pass' }).click();
  await p.waitForTimeout(2500);
  const text = await p.locator('[role=dialog]').first().innerText();
  const vals = await p.locator('[role=dialog] input').evaluateAll((e) => e.map((x) => x.value));
  const hit = [text, ...vals].join('\n').match(/shared\?s=([A-Za-z0-9_-]+)/);
  await p
    .getByRole('button', { name: 'Done' })
    .click()
    .catch(() => {});
  await p.waitForTimeout(600);
  const url = new URL(p.url());
  return {
    code: hit?.[1],
    docId: url.pathname.split('/').pop(),
    tabId: new URLSearchParams(url.hash.slice(1)).get('t'),
  };
}

/** The first tab's elements from the latest save. */
export function elementsOf(posts) {
  for (const d of [...posts].reverse()) {
    try {
      const j = JSON.parse(d);
      const tabs = j.tabs ?? j.document?.tabs;
      if (tabs?.[0]?.elements) return tabs[0].elements;
    } catch {
      // Not a document save.
    }
  }
  return [];
}

/** One seeded teammate: a visitor on the pass, with a name, a colour and a look, who stands, sits or walks. */
export async function teammate({ docId, tabId, code }, who) {
  const res = await fetch(`${R}/api/documents/${docId}/room-ticket`, {
    method: 'POST',
    headers: { 'X-Share-Code': code, origin: R },
  });
  const { ticket } = await res.json();
  if (!ticket) throw new Error(`no room ticket (${res.status})`);
  const ws = new WebSocket(
    `${R.replace('http', 'ws')}/api/documents/${docId}/ws?t=${encodeURIComponent(ticket)}`,
  );
  await new Promise((ok, no) => {
    ws.addEventListener('open', ok);
    ws.addEventListener('error', no);
  });
  const send = (m) => ws.send(JSON.stringify(m));
  send({
    kind: 'hello',
    participant: { name: who.name, color: who.colour, tabId },
    visitor: randomUUID(),
  });
  send({ kind: 'visitor-name', name: who.name });
  send({ kind: 'presence-colour', color: who.colour });
  send({ kind: 'op', op: { kind: 'tab', tabId } });
  const state = {
    x: who.x,
    y: who.y,
    facing: who.facing ?? 'down',
    walking: false,
    stepFrame: 0,
    lift: 0,
    wave: null,
    config: who.config,
    ...who.extra,
  };
  const tick = () => send({ kind: 'op', op: { kind: 'avatar', tabId, avatar: state } });
  tick();
  const timer = setInterval(tick, 400);
  return {
    say(text) {
      send({
        kind: 'op',
        op: { kind: 'avatar-say', tabId, id: randomUUID(), text, x: state.x, y: state.y },
      });
    },
    close() {
      clearInterval(timer);
      ws.close();
    },
  };
}
