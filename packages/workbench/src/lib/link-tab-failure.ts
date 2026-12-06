import { ApiError } from './api/api-error';

// The error toast for an Add to <Item> the api refused (each app's `tab-<item>-many-to-many.md`). A link between items
// in two scopes, another team's or yours from a team's, says why (`different_scope`, liveworkspace/docs/specs/004-index/
// one-explorer-contracts.md "A shared tab stays in one scope"); anything else names both sides and leaves the try-again
// to the reader. `tab` is the tab's toast name (null when it has none), `noun` the app's word for an item.
export function linkTabFailure(
  err: unknown,
  tab: string | null,
  target: string,
  noun: string,
  kind: 'tab' | 'page' = 'tab',
): string {
  if (err instanceof ApiError && err.code === 'different_scope') {
    const named = tab ?? (kind === 'page' ? 'This page' : 'This tab');
    return `${named} can only be added to a ${noun} in the same team as this one.`;
  }
  return `Could not add ${tab ?? `the ${kind}`} to ${target}.`;
}
