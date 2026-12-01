// An item's new name, as the index tells its app (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "An item's
// name"): after a rename at the index (the Explorer page, its panel, another app's picker, an API client), the index
// calls `POST <app>/api/internal/items/:id/title` with the app's key and `{title}`, off its request's path. The app
// names the item's own content so (the name its editor shows, its tab title included) and tells the editors open on it,
// so the editor and the Explorer never read two names for one item (Work Tracker 1567).

export type ItemTitle = { title: string };

// The path under the app's /api/internal a new name goes to.
export const itemTitlePath = (itemId: string) => `/items/${encodeURIComponent(itemId)}/title`;

// A new name as the app reads its body, or null for anything else (a blank name names nothing).
export function parseItemTitle(value: unknown): ItemTitle | null {
  const v = value as Record<string, unknown> | null;
  if (!v || typeof v !== 'object') return null;
  const { title } = v;
  if (typeof title !== 'string' || !title.trim()) return null;
  return { title };
}
