// The public site's glyphs (docs/specs/030-knowledgebase/publishing.md "The public site", blueprint P16, P39, P40):
// the chrome's Lucide line art and the liveknowledge mark, as inline SVG. Inline, so a page loads nothing more and its
// CSP (P22) stays as it is. Every string here is our own catalogue data, never text a person typed.
import { iconPrimsMarkup, type IconPrim } from '@liveworkspace/icons';
import {
  lucideArrowLeft,
  lucideArrowRight,
  lucideChevronRight,
  lucidePanelLeft,
  lucideSearch,
  lucideX,
} from '@liveworkspace/icons/lucide';
import { brandMarkSvg } from '@liveworkspace/brand/svg';

const line = (prims: readonly IconPrim[], size: number, name: string): string =>
  `<svg class="${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${iconPrimsMarkup(prims)}</svg>`;

/** A fold's chevron: points right while closed, turned down while open (the editor's 14 px). */
export const CHEVRON_SVG = line(lucideChevronRight, 14, 'chevron');
export const ARROW_LEFT_SVG = line(lucideArrowLeft, 16, 'arrow');
export const ARROW_RIGHT_SVG = line(lucideArrowRight, 16, 'arrow');
export const SEARCH_SVG = line(lucideSearch, 16, 'search-icon');
export const PAGES_SVG = line(lucidePanelLeft, 18, 'pages-icon');
export const CLOSE_SVG = line(lucideX, 18, 'close-icon');

let mark: string | undefined;

/** The liveknowledge mark for the badge: its colours follow the reader's appearance (its own media query), its
 *  gradient ids prefixed so nothing else on the page can collide with them. Drawn once and reused. */
export function liveknowledgeMarkSvg(): string {
  mark ??= brandMarkSvg({ app: 'liveknowledge', idPrefix: 'lk-' }).replace(
    '<svg ',
    '<svg class="badge-mark" width="18" height="18" aria-hidden="true" focusable="false" ',
  );
  return mark;
}
