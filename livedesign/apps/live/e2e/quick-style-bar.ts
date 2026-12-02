import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures';

// The Quick Style bar's helpers (docs/specs/008-canvas/quick-style-panel.md "Where it sits"): on a desktop, a sidebar
// docked on the canvas's left (a complementary landmark named "Quick Style") with every row inline. Shared by the
// quick-style specs.

export const quickBar = (page: Page): Locator =>
  page.getByRole('complementary', { name: 'Quick Style' });

// A row's title, its accessible name.
export type QuickRowTitle =
  | 'Marker colour'
  | 'Marker width'
  | 'Highlighter colour'
  | 'Highlighter width'
  | 'Stroke'
  | 'Fill'
  | 'Text colour'
  | 'Stroke width'
  | 'Stroke style'
  | 'Text alignment'
  | 'Icon alignment';

// The row in the sidebar: a row of glyph buttons is a radio group; a colour row a group of toggle buttons
// (docs/specs/004-interface-design/colour-picker.md).
export async function quickRow(page: Page, title: QuickRowTitle): Promise<Locator> {
  const row = quickBar(page).locator(
    `[role="radiogroup"][aria-label="${title}"], [role="group"][aria-label="${title}"]`,
  );
  await expect(row).toBeVisible();
  return row;
}

export async function quickChoose(page: Page, title: QuickRowTitle, option: string) {
  await (await quickRow(page, title)).getByLabel(option, { exact: true }).click();
}
