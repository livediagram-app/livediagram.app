import type { Page } from '@playwright/test';
import { expect, expectNoPageErrors, test } from '../fixtures';
import { freshUserId, installSession, type StubUser } from './session';

// Making a document is a use (docs/specs/013-workspace/explorer-home.md "Making a document";
// docs/specs/015-api/api.md "Marking a document used"), signed in, against the signed-in export: a document an
// API client makes is in Home’s Most Used or Recent unopened; one the API client makes with markUsed: false is not.

test.use({ colorScheme: 'dark', viewport: { width: 1280, height: 800 } });

function stubUser(id: string): StubUser {
  return {
    id,
    firstName: 'Ida',
    lastName: 'Maker',
    email: `${id}@example.com`,
  };
}

async function signedIn(page: Page, userId: string): Promise<Record<string, string>> {
  await page.addInitScript(() => {
    localStorage.setItem('livehuddle:v2:name-confirmed', '1');
    localStorage.setItem('livehuddle:user-preferences:v1', JSON.stringify({ tourSeen: true }));
  });
  await installSession(page, stubUser(userId));
  const token = await (await page.request.get(`/e2e/token?sub=${userId}`)).text();
  return { Authorization: `Bearer ${token}` };
}

async function apiCreate(
  page: Page,
  headers: Record<string, string>,
  name: string,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const id = crypto.randomUUID();
  const res = await page.request.post('/api/documents', {
    headers,
    data: { id, name, tabs: [{ id: crypto.randomUUID(), name: 'Tab 1', elements: [] }], ...extra },
  });
  expect(res.status(), `create ${name}`).toBe(201);
}

// Home shows each item once (liveworkspace/docs/specs/004-index/one-explorer.md "Each item shows once"): Continue takes
// the latest activity. Four newer ones, made with markUsed: false (never a use), are later, so Continue is one of
// them and the earlier ones are in Recent (or Most Used), whose cards say whether each was opened or made.
async function fillNew(page: Page, headers: Record<string, string>): Promise<void> {
  for (let i = 1; i <= 4; i++) await apiCreate(page, headers, `Newer ${i}`, { markUsed: false });
}

// Home's opened documents: Most Used's rows, and the Continue and Recent cards that say Opened (`data-activity`).
// Names match exactly: Continue's button is a second link, "Continue <name>".
const homeOpened = (page: Page) =>
  page.locator('[data-home-section="most-used"] [data-item-card], [data-activity="opened"]');

test('an API client’s document is in Home’s Most Used or Recent unless it says markUsed: false', async ({
  page,
  pageErrors,
}) => {
  const headers = await signedIn(page, freshUserId('maker'));
  await apiCreate(page, headers, 'Made by a script');
  await apiCreate(page, headers, 'One of a batch', { markUsed: false });
  await fillNew(page, headers);

  await page.goto('/explorer/home');
  await expect(
    homeOpened(page).getByRole('link', { name: 'Made by a script', exact: true }),
  ).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    homeOpened(page).getByRole('link', { name: 'One of a batch', exact: true }),
  ).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
