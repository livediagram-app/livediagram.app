import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import type { StoredDocument, StoredTab } from './stored';
import { DEBUG_STORAGE_KEY } from '../lib/workbench-keys';

// Shared fixture (docs/specs/003-system-architecture/e2e-smoke.md): every smoke test fails on an uncaught
// exception or unhandled rejection surfaced to the page — the class the
// "maximum update depth" pan-loop bug was in, which the per-test UI
// checks merely exercise. `pageErrors` collects them; assert it stays
// empty (directly, or via expectNoPageErrors in an afterEach-style
// check at the end of a test).
//
// Deliberately narrow: we listen to `pageerror` (real uncaught
// throws / rejections) and `console.error`. Expected-benign noise —
// a favicon 404, React's dev double-invoke notices — is filtered so a
// green run means "no real error", not "no output".
const IGNORED_ERROR_PATTERNS: RegExp[] = [
  /favicon/i,
  /manifest\.webmanifest/i,
  // Next.js dev-only HMR / fast-refresh chatter (absent from the CI
  // production build, present when reusing a local `pnpm dev`).
  /\[Fast Refresh\]/i,
  /Download the React DevTools/i,
  // Chromium logs every non-2xx fetch/XHR to the console as a generic
  // "Failed to load resource" line — browser chrome, not app logic,
  // and never carries the URL. Expected app flows probe endpoints that
  // 404 (a fresh guest's participant is looked-up-then-created). Real
  // failures surface as uncaught throws via `pageerror`, which we do
  // catch; this generic line is noise.
  /Failed to load resource/i,
];

function isIgnored(text: string): boolean {
  return IGNORED_ERROR_PATTERNS.some((re) => re.test(text));
}

// The editor's debug flag (docs/specs/003-system-architecture/console-logging.md): the suite drives
// the production build, which writes its trace lines only with it set, and specs wait for some of
// them. Set before any page of the context loads.
export async function enableDebugLogs(context: BrowserContext): Promise<void> {
  await context.addInitScript(
    ([key]) => {
      try {
        localStorage.setItem(key, '*');
      } catch {
        // A page with no storage (about:blank, a sandboxed frame) has no trace lines to show.
      }
    },
    [DEBUG_STORAGE_KEY] as const,
  );
}

// The Receptionist's welcome (docs/specs/008-canvas/receptionist.md "The welcome", kept under the Avatar tour's
// `avatarTourSeen`) and the element tours (docs/specs/007-editor/element-tours.md) open over the canvas on arrival, and
// their bubbles and overlays would take the presses of every spec there (a walk click landing on the welcome picks a
// topic instead); they have their own unit tests. Marked seen for every page of the context. Specs that make their own
// contexts (a second person, a Viewer) call it too.
export async function markModeToursSeen(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const key = 'livehuddle:user-preferences:v1';
    try {
      const prefs = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
      if (prefs.avatarTourSeen !== true || !Array.isArray(prefs.elementTourKinds))
        localStorage.setItem(
          key,
          JSON.stringify({
            ...prefs,
            avatarTourSeen: true,
            // Element tours (docs/specs/007-editor/element-tours.md): every toured kind.
            elementTourKinds: ['portal'],
          }),
        );
    } catch {
      // No storage: nothing to mark.
    }
  });
}

// Signed-in runs sign their pages in (signed-in/session.ts): no guest for them.
const PAGES_SIGN_IN = process.env.E2E_SIGNED_IN === '1';

/**
 * A context's storage with Real 3D drawn, for the specs that test the drawing (`test.use({ storageState: DRAWN_SCENE })`):
 * the config starts every other context with it switched off (docs/specs/003-system-architecture/e2e-smoke.md).
 */
export const DRAWN_SCENE = { cookies: [], origins: [] };

export const test = base.extend<{ pageErrors: string[]; freshVisitor: boolean }>({
  // A test of the first visit itself opts out of holdMintedGuest (docs/specs/003-system-architecture/e2e-smoke.md
  // "Every test opens as a returning guest"); e2e/guest-first.test.ts keeps it to that one test.
  freshVisitor: [false, { option: true }],
  context: async ({ context, freshVisitor }, use) => {
    await enableDebugLogs(context);
    await markModeToursSeen(context);
    if (!freshVisitor && !PAGES_SIGN_IN) await holdMintedGuest(context);
    await use(context);
  },
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => {
      const text = `${err.name}: ${err.message}`;
      if (!isIgnored(text)) errors.push(text);
    });
    page.on('console', (msg) => {
      if (msg.type() !== 'error') return;
      const text = msg.text();
      if (!isIgnored(text)) errors.push(text);
    });
    await use(errors);
  },
});

export { expect };

// Assert the collected errors are empty with a readable failure that
// names what leaked.
export function expectNoPageErrors(pageErrors: string[]): void {
  expect(pageErrors, `unexpected page errors:\n${pageErrors.join('\n')}`).toEqual([]);
}

/**
 * Opens a focused control's context menu from the keyboard. Chromium turns Shift+F10 into a `contextmenu` event on
 * Windows and Linux only: macOS has no such key (VoiceOver's VO+Shift+M sends the event itself), so there the test
 * sends the event the platform would.
 */
export async function openContextMenuFromKeyboard(target: Locator): Promise<void> {
  await target.focus();
  if (process.platform === 'darwin') await target.dispatchEvent('contextmenu');
  else await target.page().keyboard.press('Shift+F10');
}

// The wizard is a static export: its buttons are in the HTML before React attaches their handlers. A mode
// card clicked in that gap is kept and acted on at hydration (new-document-route.md "A choice before
// hydration"), but every other control's click in that gap does nothing, more often the busier the
// machine. React tags every element it has hydrated with a `__reactProps$` key; wait for it on the
// element about to be used.
export async function untilHydrated(locator: Locator): Promise<void> {
  await expect
    .poll(() =>
      locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith('__reactProps$'))),
    )
    .toBe(true);
}

// /new makes a Blank Space at once (docs/specs/007-editor/new-document-route.md "No welcome screen") and lands on the
// editor with Start a Space over the canvas (docs/specs/007-editor/start-diagramming.md). `mode` is kept for the specs
// that pass it: there is one mode.
// Resolves to the new document's id; `url` carries a `/new?folder=` / `?team=` context. Without one the document is
// made on livehuddle (serverNewUrl), so a spec can seed it, share it or watch its saves; pass `'/new'` for a guest's
// own create, which keeps it Offline.
export async function createInMode(page: Page, _mode: string, url?: string): Promise<string> {
  await page.goto(url ?? (await serverNewUrl(page)));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  return new URL(page.url()).pathname.split('/').pop()!;
}

// The start screen over a new tab, by its title (Start a Space).
const startScreen = (page: Page, title: RegExp = /^Start /) =>
  page.getByRole('region', { name: title });

// Tours never start or offer themselves (docs/specs/007-editor/editor-tour.md "Where it appears": the footer's
// Start Tour button is the one way in), so there is nothing to dismiss: kept so the specs that call it need not change.
export async function dismissQuickTour(_page: Page): Promise<void> {}

// A blank canvas straight away: /new?blank=1, the Start Blank link, its start closed (docs/specs/007-editor/new-document-route.md), made on livehuddle (serverNewUrl) so seedTab can write it.
export async function openStartBlank(page: Page): Promise<void> {
  await page.goto(await serverNewUrl(page, '/new?blank=1'));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);
}

// A blank tab in Workshop mode straight away: /new?template=blank-session creates it
// (docs/specs/012-collaboration/workshop-mode.md "Templates"). Where the session kit lives: the
// Collaborate and Stickers categories.
export async function openBlankSession(page: Page): Promise<void> {
  await page.goto(await serverNewUrl(page, '/new?template=blank-session'));
  await page.locator('[data-canvas-a11y-root]').waitFor({ timeout: 30_000 });
  await dismissQuickTour(page);
}

// A blank Space through /new, then the start screen's × (a blank canvas, docs/specs/007-editor/start-diagramming.md
// "Bringing it back").
export async function startBlankDocument(page: Page): Promise<void> {
  await createInMode(page, 'workshop');
  const start = startScreen(page, /^Start a Space$/);
  await start.getByRole('button', { name: 'Close' }).click();
  await start.waitFor({ state: 'detached' });
}

// A /new address that makes the document on livehuddle. A guest's own /new makes it Offline
// (docs/specs/006-document/save-locations.md "The default depends on who is creating"), where the index holds no item
// and so gives no grant (seedTab's grant request answers 404). A `?folder=` context names a place on the server, so
// /new makes it there whoever is creating. The page becomes a minted guest (its token where the app keeps it, so /new
// never leaves for the guest handoff), or keeps the guest a spec already gave it or its context (adoptGuest), or the
// account it is signed in as (adoptAccount), and the folder is one of theirs, made at the index.
export async function serverNewUrl(page: Page, url = '/new'): Promise<string> {
  let owner = adoptedGuests.get(page) ?? adoptedGuests.get(page.context());
  if (!owner) {
    owner = await mintGuest(page.request);
    await adoptGuest(page, owner);
  }
  const res = await page.request.post('/api/index/folders', {
    headers: ownerHeaders(owner),
    data: { name: 'e2e' },
  });
  expect(res.ok(), `folder create: ${res.status()}`).toBe(true);
  const { folder } = (await res.json()) as { folder: { id: string } };
  const at = new URL(url, 'http://e2e.invalid');
  at.searchParams.set('folder', folder.id);
  return `${at.pathname}${at.search}`;
}

export type Seed = Record<string, unknown>[];

// Write the seed into the new document's first tab through the api, reload.
export async function seedTab(page: Page, elements: Seed): Promise<void> {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? '/api';
  const documentId = new URL(page.url()).pathname.split('/').filter(Boolean).pop()!;
  const headers = await pageOwnerHeaders(page, { 'Content-Type': 'application/json' }, documentId);
  await page.evaluate(
    async ({ base, elements, headers }) => {
      const id = location.pathname.split('/').filter(Boolean).pop()!;
      let tab: Record<string, unknown> | null = null;
      let tabId = '';
      for (let i = 0; i < 50 && !tab; i += 1) {
        const liveDoc = (await (
          await fetch(`${base}/documents/${id}`, { headers })
        ).json()) as StoredDocument;
        tabId = liveDoc.document?.tabs?.[0]?.id ?? '';
        if (tabId) {
          const got = (await (
            await fetch(`${base}/documents/${id}/tabs/${tabId}`, { headers })
          ).json()) as StoredTab;
          tab = got.tab ?? null;
          // A blank tab saves its Avatar Pad just after it opens (docs/specs/009-elements/avatar-pad.md "Every
          // Space and blank tab has one"): seeding before that save lands would be overwritten by it. So while the
          // canvas shows a pad, wait for the saved tab to hold one.
          const padShown = document.querySelector(
            '[data-canvas-a11y-root] [role="img"][aria-label="Avatar pad"]',
          );
          const els = (tab?.elements ?? []) as { shape?: string }[];
          if (padShown && !els.some((el) => el.shape === 'avatar-pad')) tab = null;
        }
        if (!tab) await new Promise((r) => setTimeout(r, 100));
      }
      if (!tab) throw new Error('the new document never saved its first tab');
      const res = await fetch(`${base}/documents/${id}/tabs/${tabId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ ...tab, elements }),
      });
      if (!res.ok) throw new Error(`seeding failed: ${res.status}`);
    },
    { base: apiBase, elements, headers },
  );
  await page.reload();
  await page.locator('[data-canvas-a11y-root]').waitFor();
  await dismissQuickTour(page);
  // The seeded elements pop in (a short scale animation) after the canvas mounts: a test that
  // measures or drags one before it settles works from a box that is still changing.
  const first = elements.find((el) => typeof el.id === 'string');
  if (first) await settledBox(page.locator(`[data-element-id="${String(first.id)}"]`).first());
}

// A guest as production makes one: liveworkspace's guest token (docs/specs/014-identity/auth-and-guest-access.md),
// here from the e2e stack's accounts stand-in, which signs it with the key the api verifies against. The id is
// the token's own `guest_<uuid>`.
const guestTokens = new Map<string, string>();

export async function mintGuest(
  request: import('@playwright/test').APIRequestContext,
): Promise<string> {
  const res = await request.get('/e2e/guest-token');
  expect(res.ok()).toBe(true);
  const { token, guestId } = (await res.json()) as { token: string; guestId: string };
  guestTokens.set(guestId, token);
  return guestId;
}

export function guestTokenFor(owner: string): string | null {
  return guestTokens.get(owner) ?? null;
}

// Whom each page or context opens as, so serverNewUrl keeps a spec's own guest rather than minting a second.
const adoptedGuests = new WeakMap<Page | BrowserContext, string>();

// The page (or every page of a context) opens as this guest: its token is where the app keeps it.
export async function adoptGuest(target: Page | BrowserContext, owner: string): Promise<void> {
  const token = guestTokens.get(owner);
  if (!token) throw new Error(`no guest token for ${owner}: mint it with mintGuest`);
  adoptedGuests.set(target, owner);
  await target.addInitScript((t) => {
    try {
      localStorage.setItem('livehuddle:v2:guest-token', t);
    } catch {
      // A page with no storage keeps none.
    }
  }, token);
}

// Every test's context opens as a returning guest (docs/specs/003-system-architecture/e2e-smoke.md "Every test opens as
// a returning guest"): a browser with no token leaves /new, the Explorer and the canvas for the guest handoff and comes
// back, and a check that lands during that round trip loses its page ("Execution context was destroyed"). Kept only
// while the page holds no token, so a spec's own adoptGuest wins whichever init script runs first.
async function holdMintedGuest(context: BrowserContext): Promise<void> {
  const owner = await mintGuest(context.request);
  adoptedGuests.set(context, owner);
  await context.addInitScript((t) => {
    try {
      if (!localStorage.getItem('livehuddle:v2:guest-token'))
        localStorage.setItem('livehuddle:v2:guest-token', t);
    } catch {
      // A page with no storage keeps none.
    }
  }, guestTokens.get(owner));
}

// The page opens signed in as this account (signed-in/session.ts installSession puts the session where the app reads
// it): serverNewUrl then makes its folder as the account, never as a guest it would mint, whose folder the account
// may not file in ("Couldn't file the canvas there").
export function adoptAccount(page: Page, userId: string, token: string): void {
  guestTokens.set(userId, token);
  adoptedGuests.set(page, userId);
}

// A guest's request headers: their guest token as the Bearer.
export function ownerHeaders(
  owner: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = guestTokens.get(owner);
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

// The index's grant on a document for whoever `headers` names (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants"):
// every api request about one document carries it as X-Index-Grant.
export async function documentGrant(
  request: import('@playwright/test').APIRequestContext,
  headers: Record<string, string>,
  documentId: string,
): Promise<string> {
  const res = await request.post(`/api/index/items/${encodeURIComponent(documentId)}/grant`, {
    headers,
  });
  expect(res.ok(), `grant on ${documentId}: ${res.status()}`).toBe(true);
  return ((await res.json()) as { grant: string }).grant;
}

// ownerHeaders plus the grant on one document.
export async function documentHeaders(
  request: import('@playwright/test').APIRequestContext,
  owner: string,
  documentId: string,
  extra: Record<string, string> = {},
): Promise<Record<string, string>> {
  const headers = ownerHeaders(owner);
  return {
    ...headers,
    'X-Index-Grant': await documentGrant(request, headers, documentId),
    ...extra,
  };
}

// A document made as the app makes one: the item at the index first, then its content with the grant the create
// answers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items"). `data` is the api's create body ({ id, name,
// tabs, ... }). Answers the content create's response.
export async function seedDocumentItem(
  request: import('@playwright/test').APIRequestContext,
  owner: string | Record<string, string>,
  data: { id: string; name: string } & Record<string, unknown>,
): Promise<import('@playwright/test').APIResponse> {
  const headers = typeof owner === 'string' ? ownerHeaders(owner) : owner;
  const made = await request.post('/api/index/items', {
    headers,
    data: { id: data.id, app: 'livehuddle', title: data.name },
  });
  expect(made.ok(), `index create: ${made.status()}`).toBe(true);
  const { grant } = (await made.json()) as { grant: { grant: string } };
  return request.post('/api/documents', {
    headers: { ...headers, 'X-Index-Grant': grant.grant, 'Content-Type': 'application/json' },
    data,
  });
}

// The page's OWN guest identity as request headers, for api calls a spec makes from inside the page
// (`page.evaluate`, which cannot import this module): the guest token the app keeps, and with `documentId` the grant
// on that document. Read once, before the evaluate, and passed in as an argument.
export async function pageOwnerHeaders(
  page: Page,
  extra: Record<string, string> = {},
  documentId?: string,
): Promise<Record<string, string>> {
  const token = await page.evaluate(() => localStorage.getItem('livehuddle:v2:guest-token'));
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  if (documentId) headers['X-Index-Grant'] = await documentGrant(page.request, headers, documentId);
  return { ...headers, ...extra };
}

// A box once it has stopped moving: a surface that pops in (the `pop-in` scale animation) reports a
// smaller, then overshooting, box until it settles, so one measurement mid-animation, or two from
// different frames, misplaces its edges.
export async function settledBox(
  locator: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  let last = '';
  let box: { x: number; y: number; width: number; height: number } | null = null;
  await expect
    .poll(async () => {
      box = await locator.boundingBox();
      const now = JSON.stringify(box);
      const still = box !== null && now === last;
      last = now;
      return still;
    })
    .toBe(true);
  return box!;
}

/** Presses a piece as a person does in the 3D Space: the mouse at the middle of its box on the floor. The box itself
 *  takes no press (what it draws is hidden under the piece's model, app/space-3d.css), so the press lands on the
 *  floor and the scene hands it to the model it meets there (docs/specs/008-canvas/3d-view.md "Editing in 3D"). A
 *  locator's own click would wait for the box to take it. */
export async function pressPiece(
  piece: Locator,
  options: { button?: 'left' | 'right'; double?: boolean } = {},
): Promise<void> {
  const r = await settledBox(piece);
  const x = r.x + r.width / 2;
  const y = r.y + r.height / 2;
  const mouse = piece.page().mouse;
  if (options.double) await mouse.dblclick(x, y);
  else await mouse.click(x, y, { button: options.button ?? 'left' });
}

/** A palette tile, from its category's flyout on the category bar (docs/specs/007-editor/toolbar-layout.md "The
 *  category bar"): opens the category (a press, so it stays open whatever the pointer does next) unless its flyout is
 *  already showing, and returns the tile. */
export async function paletteTile(page: Page, name: string, category = 'Office'): Promise<Locator> {
  const flyout = page.locator('[data-category-flyout]');
  const button = page.locator(`[data-category-bar-button][aria-label="${category}"]`);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  const tile = flyout.getByRole('button', { name, exact: true }).first();
  await tile.waitFor();
  return tile;
}
