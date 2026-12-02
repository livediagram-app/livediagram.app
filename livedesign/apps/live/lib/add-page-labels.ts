// What the + beside the last page adds (docs/specs/007-editor/pages-mode.md "Adding a page"):
// another page like the last, named for what it is ("Add Logo Page", "Add iPhone
// Screen"), so the button says exactly what a press makes.
import { pageKindOf, WIREFRAME_DEVICES, type Page, type PageKind } from '@livedesign/design';

const KIND_NOUN: Record<PageKind, string> = {
  logo: 'Logo Page',
  wireframe: 'Screen',
  photo: 'Photo Page',
  model: 'Model Page',
};

/** The page a press of the + adds, in words: its kind, a wireframe page's device with it. */
function anotherPageNoun(page: Pick<Page, 'kind' | 'device'>): string {
  const kind = pageKindOf(page);
  // A page whose kind is not chosen yet adds another like it: a page.
  if (!kind) return 'Page';
  if (kind !== 'wireframe') return KIND_NOUN[kind];
  const device = page.device ?? 'iphone';
  const label = WIREFRAME_DEVICES[device].label;
  // A browser shows a page, a watch a face; every other device a screen.
  return device === 'browser'
    ? 'Browser Page'
    : device === 'watch'
      ? 'Watch Face'
      : `${label} Screen`;
}

/** The + button's name: "Add Logo Page", "Add iPhone Screen". */
export function addAnotherLabel(page: Pick<Page, 'kind' | 'device'>): string {
  return `Add ${anotherPageNoun(page)}`;
}

/** Contents' footer button, short enough for its row: "Add Logo Page", "Add Screen", "Add Photo Page"
 *  (the device is the tooltip's). */
export function addPageLabel(page: Pick<Page, 'kind' | 'device'> | undefined): string {
  const kind = page ? pageKindOf(page) : undefined;
  if (!kind) return 'Add Page';
  return kind === 'wireframe' ? 'Add Screen' : `Add ${KIND_NOUN[kind]}`;
}
