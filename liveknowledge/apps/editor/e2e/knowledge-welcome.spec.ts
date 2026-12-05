import { expect, expectNoPageErrors, test } from './fixtures';
import { startScreen, titleOf } from './knowledgebase';

// The welcome wizard (docs/specs/030-knowledgebase/welcome-wizard.md): after a new knowledgebase's start, its creator
// picks a theme and a Review Period (a guest's new knowledgebase is kept Offline, so AI Editing is not offered), once.
// The one spec with the wizard on: every other spec's context turns it off (fixtures.ts turnOffWelcome).
test.use({ welcomeWizard: true });

const wizard = (page: import('@playwright/test').Page) =>
  page.getByRole('dialog', { name: /^Welcome to / });

test('follows the start, and Skip ends it for good', async ({ page, pageErrors }) => {
  await page.goto('/new');
  await page.waitForURL(/\/document\/[0-9a-f-]{36}/, { timeout: 30_000 });
  const start = startScreen(page);
  await expect(start).toBeVisible({ timeout: 30_000 });
  // Never over the start: the two are one first run, one after the other.
  await expect(wizard(page)).toHaveCount(0);
  await start.getByRole('button', { name: /^Blank Knowledgebase:/ }).click();
  await expect(wizard(page)).toBeVisible({ timeout: 30_000 });
  await expect(wizard(page).getByRole('heading', { name: 'Choose a Theme' })).toBeVisible();

  await wizard(page).getByRole('button', { name: 'Skip' }).click();
  await expect(wizard(page)).toHaveCount(0);
  await page.reload();
  await titleOf(page).waitFor({ timeout: 30_000 });
  await expect(wizard(page)).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});

test('Finish saves the theme and the Review Period and lands on the knowledgebase', async ({
  page,
  pageErrors,
}) => {
  // Start Blank skips the start: the wizard comes at once.
  await page.goto('/new?blank=1');
  await expect(wizard(page)).toBeVisible({ timeout: 30_000 });
  // The radio itself is visually hidden in its card's clipped corner: pick by clicking the card, as a person does.
  await wizard(page).locator('[data-welcome-theme="ocean"]').click();
  await expect(wizard(page).getByRole('radio', { name: 'Ocean' })).toBeChecked();
  await wizard(page).getByRole('button', { name: 'Next' }).click();
  await expect(
    wizard(page).getByRole('heading', { name: 'How Often Should Pages Be Reviewed?' }),
  ).toBeVisible();
  await wizard(page).getByRole('radio', { name: 'Every 30 Days' }).click();
  await expect(wizard(page).getByText(/comes due for review on/)).toBeVisible();
  await wizard(page).getByRole('button', { name: 'Finish' }).click();
  await expect(wizard(page)).toHaveCount(0);
  await expect(page.getByText(/^All set\./)).toBeVisible();
  await page.reload();
  await titleOf(page).waitFor({ timeout: 30_000 });
  await expect(wizard(page)).toHaveCount(0);
  expectNoPageErrors(pageErrors);
});
