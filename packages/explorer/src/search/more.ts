// The Search panel's More group for the Explorer page (liveworkspace/docs/specs/010-site/site.md "The Explorer", Search;
// Work Tracker 1574): what the inline search did, now steps from the panel, so nothing it found is lost. All Results
// opens Search results for the words (every match, with its filter chips); on a list that takes a lens, Filter This
// List narrows the list on screen by them, tokens (`made-by:ai edited:7d`) read by the same grammar.

import { quoted } from '../quoted';
import { DEFAULT_BASE_PATH, explorerPath, lensViewOf, withLens, type ExplorerView } from '../views';
import type { SearchMore } from './SearchPanel';

/** The More group's steps for `view`, the page under the panel, as a SearchPanel `moreFor`. */
export function searchMoreFor(
  view: ExplorerView,
  basePath = DEFAULT_BASE_PATH,
): (q: string) => SearchMore[] {
  // Search results itself is a list too: its words are the ones replaced, so it offers All Results alone.
  const filters = lensViewOf(view.kind) !== null && view.kind !== 'search';
  return (q) => [
    {
      id: 'all-results',
      label: `All Results for ${quoted(q)}`,
      href: explorerPath({ kind: 'search', q }, basePath),
    },
    ...(filters
      ? [
          {
            id: 'filter-list',
            label: `Filter This List by ${quoted(q)}`,
            href: explorerPath(withLens(view, q), basePath),
          },
        ]
      : []),
  ];
}
