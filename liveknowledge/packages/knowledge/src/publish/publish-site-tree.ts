// A public site's page tree (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P39): the
// editor's sidebar rows as HTML. A page is one row, indented inside its box so the hover and current tint span the
// sidebar; a page with subpages folds with `<details>`, its chevron inside the row, so folding needs no script.
import { escapeHtml } from './publish-writing';
import { CHEVRON_SVG } from './publish-site-icons';
import type { IconExportArt } from '@liveworkspace/icons';

/** A page of the site's tree, by address; the first is the front page. */
export type SiteTreeEntry = {
  address: string;
  title: string;
  /** The page's icon as the snapshot keeps it: the emoji itself, or `i:<id>` for a catalogue icon (P39). */
  icon: string | null;
  /** The parent page's address; null at the top. */
  parent: string | null;
  /** Its first words (the meta description), for the contents and the subpage cards; absent draws none. */
  description?: string;
  /** When it was last saved, for the contents and Recently Updated; absent draws none. */
  savedAt?: number;
};

export const UNTITLED_PAGE = 'Untitled Page';
/** The deepest level drawn: a page further down is still read at its address, reached from its parent. */
export const TREE_MAX_LEVEL = 8;

export const titleOf = (title: string): string => title.trim() || UNTITLED_PAGE;

/** A catalogue icon's art by its id (the api passes `resolveIconExportArt`); none leaves the icon out. */
export type IconArtOf = (iconId: string) => IconExportArt | undefined;

/** How the snapshot marks a catalogue icon: `i:` and its id. Any other icon is the emoji itself. */
export const CATALOGUE_ICON_PREFIX = 'i:';

/** A page's icon drawn: its emoji as text, or a catalogue icon as inline SVG in the text's colour (the editor's
 *  line weight, 1.25 px at any size); '' for none, or a catalogue id the art does not hold. Its size is the box's. */
export function iconHtml(icon: string | null, artOf?: IconArtOf): string {
  if (!icon) return '';
  if (!icon.startsWith(CATALOGUE_ICON_PREFIX)) return escapeHtml(icon);
  const art = artOf?.(icon.slice(CATALOGUE_ICON_PREFIX.length));
  if (!art) return '';
  const paint = art.colored
    ? ''
    : ' fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"';
  return `<svg class="art" viewBox="0 0 24 24"${paint} aria-hidden="true" focusable="false">${art.markup}</svg>`;
}

/** A page's icon in its 16 px box; an empty box when a sibling has one, so their titles line up. */
export function glyphHtml(icon: string | null, artOf?: IconArtOf, slot = false): string {
  const drawn = iconHtml(icon, artOf);
  return drawn || slot ? `<span class="glyph" aria-hidden="true">${drawn}</span>` : '';
}

/** The tree as nested lists of rows, open on the way to `current` (null on the search page). */
export function treeHtml(
  tree: readonly SiteTreeEntry[],
  current: string | null,
  pathOf: (address: string) => string,
  artOf?: IconArtOf,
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
      const label = `${glyphHtml(entry.icon, artOf, slot)}<span class="text">${e(titleOf(entry.title))}</span>`;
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
