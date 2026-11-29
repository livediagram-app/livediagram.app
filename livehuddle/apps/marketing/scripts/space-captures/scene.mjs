// ROUTER_URL=http://localhost:<router port> node scene.mjs <scene> [light|dark|both]
// Takes one real capture of the 3D Space (docs/specs/019-marketing/marketing-site.md "Real captures"). Run livehuddle
// locally first (never production), one scene at a time (each is a WebGL page). Opens the scene's template Space in a
// headless Chromium, shares it with a Participant pass, walks the made-up team in, frames it and saves a PNG per
// appearance (out/<scene>-light.png, -dark.png; git-ignored). Then `node crop.mjs` cuts and encodes the crops.
// Playwright is the editor's dev dependency, so install at the root first.
import { closeAll, elementsOf, openSpace, shareSpace, shotPath, teammate } from './space.mjs';
import { SCENES } from './scenes.mjs';

const name = process.argv[2];
const which = process.argv[3] ?? 'both';
const sc = SCENES[name];
if (!sc) throw new Error(`no scene ${name}; one of ${Object.keys(SCENES).join(', ')}`);

// Your character's feet, from its box on the canvas.
async function feetOf(p) {
  const st = await p.locator('[data-avatar="self"]').getAttribute('style');
  const [, x, y] = st.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/);
  const w = Number(st.match(/width: ([\d.]+)px/)[1]);
  const h = Number(st.match(/height: ([\d.]+)px/)[1]);
  return { x: Number(x) + w / 2, y: Number(y) + h };
}

// Walk your character to a point with the arrow keys, a burst at a time.
async function walkTo(p, to) {
  for (let i = 0; i < 60; i++) {
    const at = await feetOf(p);
    const dx = to.x - at.x;
    const dy = to.y - at.y;
    if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
    const key =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'ArrowRight'
          : 'ArrowLeft'
        : dy > 0
          ? 'ArrowDown'
          : 'ArrowUp';
    await p.keyboard.down(key);
    await p.waitForTimeout(Math.min(600, Math.max(40, Math.max(Math.abs(dx), Math.abs(dy)) * 1.2)));
    await p.keyboard.up(key);
    await p.waitForTimeout(120);
  }
}

const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

async function run(dark) {
  const { p, posts } = await openSpace(sc.template, { dark, keepWelcome: sc.keepWelcome });
  const share = sc.people ? await shareSpace(p) : null;
  const els = elementsOf(posts);
  const byShape = (shape, n = 0) => els.filter((e) => e.shape === shape)[n];
  const people = sc.people ? sc.people({ els, byShape }) : [];
  const bots = [];
  for (const who of people) bots.push(await teammate(share, who));
  // The canvas takes the keys once it has focus.
  await p
    .locator('[data-canvas-a11y-root]')
    .focus()
    .catch(() => {});
  if (sc.self) {
    const path = [sc.self({ els, byShape })].flat();
    for (const step of path) await walkTo(p, step);
    const facing = path[path.length - 1].facing;
    if (facing) {
      await p.keyboard.down(KEYS[facing]);
      await p.waitForTimeout(30);
      await p.keyboard.up(KEYS[facing]);
    }
  }
  for (let i = 0; i < (sc.zoomOut ?? 0); i++)
    await p.getByRole('button', { name: 'Zoom Out' }).click();
  for (let i = 0; i < (sc.zoomIn ?? 0); i++)
    await p.getByRole('button', { name: 'Zoom In' }).click();
  // The arrows at the screen's edge point at people out of view: none belong in a still.
  await p.addStyleTag({ content: '[data-people-arrows]{display:none!important}' });
  if (sc.before) await sc.before(p);
  await p.mouse.move(5, 600);
  await p.waitForTimeout(2500);
  people.forEach((who, i) => who.say && bots[i].say(who.say));
  await p.waitForTimeout(1200);
  const file = shotPath(`${name}-${dark ? 'dark' : 'light'}`);
  await p.screenshot({ path: file });
  console.log('saved', file);
  for (const b of bots) b.close();
  await p.context().close();
}

if (which !== 'dark') await run(false);
if (which !== 'light') await run(true);
await closeAll();
