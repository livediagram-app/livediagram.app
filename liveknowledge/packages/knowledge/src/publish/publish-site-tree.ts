// A public site's page tree (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P39): the
// editor's sidebar rows as HTML. A page is one row, indented inside its box so the hover and current tint span the
// sidebar; a page with subpages folds with `<details>`, its chevron inside the row, so folding needs no script.
import { escapeHtml } from './publish-writing';
import { CHEVRON_SVG } from './publish-site-icons';

/** A page of the site's tree, by address; the first is the front page. */
export type SiteTreeEntry = {
  address: string;
  title: string;
  icon: string | null;
  /** The parent page's address; null at the top. */
  parent: string | null;
};

export const UNTITLED_PAGE = 'Untitled Page';
/** The deepest level drawn: a page further down is still read at its address, reached from its parent. */
export const TREE_MAX_LEVEL = 8;

export const titleOf = (title: string): string => title.trim() || UNTITLED_PAGE;

/** A page's emoji in its 16 px box; an empty box when a sibling has one, so their titles line up. */
export const glyphHtml = (icon: string | null, slot = false): string =>
  icon
    ? `<span class="glyph" aria-hidden="true">${escapeHtml(icon)}</span>`
    : slot
      ? '<span class="glyph" aria-hidden="true"></span>'
      : '';

/** The tree as nested lists of rows, open on the way to `current` (null on the search page). */
export function treeHtml(
  tree: readonly SiteTreeEntry[],
  current: string | null,
  pathOf: (address: string) => string,
): string {
  const children = new Map<string | null, SiteTreeEntry[]>();
  for (const entry of tree) {
    const list = children.get(entry.parent) ?? [];
    list.push(entry);
    children.set(entry.parent, list);
  }
  const byAddress = new Map(tree.map((t) => [t.address, t]));
  const onPath = new Set<string>();
  for (let at = current; at !== null; at = byAddress.get(at)?.parent ?? null) {
    if (onPath.has(at)) break;
    onPath.add(at);
  }
  const e = escapeHtml;
  const list = (parent: string | null, level: number): string => {
    const siblings = children.get(parent) ?? [];
    const slot = siblings.some((s) => s.icon);
    const items = siblings.map((entry) => {
      const here = entry.address === current;
      const cls = `row${here ? ' current' : ''}`;
      const href = e(pathOf(entry.address));
      const aria = here ? ' aria-current="page"' : '';
      const label = `${glyphHtml(entry.icon, slot)}<span class="text">${e(titleOf(entry.title))}</span>`;
      const style = ` style="--level:${level}"`;
      const below =
        level < TREE_MAX_LEVEL && children.has(entry.address) ? list(entry.address, level + 1) : '';
      if (!below)
        return `<li><a class="${cls}"${style} href="${href}"${aria}><span class="fold" aria-hidden="true"></span><span class="label">${label}</span></a></li>`;
      return `<li><details${onPath.has(entry.address) ? ' open' : ''}><summary class="${cls}"${style}><span class="fold" aria-hidden="true">${CHEVRON_SVG}</span><a class="label" href="${href}"${aria}>${label}</a></summary>${below}</details></li>`;
    });
    return `<ul>${items.join('')}</ul>`;
  };
  return list(null, 1);
}
