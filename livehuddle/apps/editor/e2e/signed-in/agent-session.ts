import type { Page } from '@playwright/test';
import { seedToken } from '../accounts-stub';
import { expect } from '../fixtures';
import type { StubUser } from './session';

// What the agent specs share (docs/specs/024-agents/): Webber, signed in, with his own unshared document holding one
// square, his participant row, and an API token for his agent; and opening that document until its room greets the
// editor.

export const CANVAS = '[data-canvas-a11y-root]';
export const WEBBER: StubUser = {
  firstName: 'Webber',
  lastName: 'Takken',
  email: 'webber@example.com',
};

export type Setup = { id: string; tabId: string; token: string; session: Record<string, string> };

// Webber's personal document with one square, his participant row, and an API token for his agent.
export async function arrange(page: Page, baseURL: string, userId: string): Promise<Setup> {
  const jwt = await (await page.request.get(`/e2e/token?sub=${userId}`)).text();
  const session = { Authorization: `Bearer ${jwt}`, Origin: new URL(baseURL).origin };
  await page.request.put(`/api/participants/${userId}`, {
    headers: session,
    data: { name: 'Webber Takken', color: '#f59e0b' },
  });
  const id = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const created = await page.request.post('/api/documents', {
    headers: session,
    data: {
      id,
      name: 'Payments',
      tabs: [
        {
          id: tabId,
          name: 'Board',
          elements: [
            {
              id: 'api',
              type: 'shape',
              shape: 'desk',
              x: 200,
              y: 200,
              width: 180,
              height: 80,
              label: 'API',
            },
          ],
        },
      ],
    },
  });
  expect(created.ok()).toBe(true);
  // The agent's API token, made on liveworkspace.app.
  const { secret: token } = await seedToken(page.request, {
    userId,
    email: WEBBER.email,
    name: 'agent',
  });
  return { id, tabId, token, session };
}

export async function agentSubmits(page: Page, s: Setup, body: unknown) {
  return page.request.post(`/api/documents/${s.id}/tabs/${s.tabId}/changesets`, {
    headers: { Authorization: `Bearer ${s.token}`, 'X-Livehuddle-Client': 'cli' },
    data: body,
  });
}

export async function storedIds(page: Page, s: Setup): Promise<string[]> {
  const res = await page.request.get(`/api/documents/${s.id}/tabs/${s.tabId}`, {
    headers: { Authorization: `Bearer ${s.token}` },
  });
  const { tab } = (await res.json()) as { tab: { elements: { id: string }[] } };
  return tab.elements.map((e) => e.id);
}

// Opens the document and waits for its room to greet the editor: from then on a changeset is relayed
// live (one that lands before is caught up by the join check, without a toast).
export async function open(page: Page, s: Setup) {
  await page.addInitScript(() => {
    localStorage.setItem('livehuddle:v2:name-confirmed', '1');
    localStorage.setItem('livehuddle:user-preferences:v1', JSON.stringify({ tourSeen: true }));
  });
  // The greeting is waited for from the moment the socket opens: a fast room greets before `goto` returns, and a
  // wait started after it would miss the frame.
  const greeted = page
    .waitForEvent('websocket', (ws) => ws.url().includes(`/documents/${s.id}/ws`))
    .then((ws) =>
      ws.waitForEvent('framereceived', (f) => String(f.payload).includes('"kind":"presence"')),
    );
  await page.goto(`/document/${s.id}`);
  await greeted;
  await page.locator(CANVAS).waitFor();
  // A desk's words are drawn by its model in the 3D Space, not by its hidden flat drawing (docs/specs/008-canvas/
  // 3d-engine.md), so it is found by its box's name (docs/specs/004-interface-design/canvas-accessibility.md).
  await expect(
    page.locator(CANVAS).getByRole('img', { name: 'Desk "API"', exact: true }),
  ).toBeVisible();
}
