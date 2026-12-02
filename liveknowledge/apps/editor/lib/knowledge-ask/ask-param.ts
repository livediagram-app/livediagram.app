// A question from elsewhere (docs/specs/030-knowledgebase/search-and-ask.md "The views": `?view=ask&ask=<question>`):
// Explorer Home's Ask Knowledge opens Ask with it. Taken once: `ask` leaves the address at once, so a reload, Back or
// a copied link asks nothing again.

/** The longest question taken from an address; past it the rest is dropped. */
export const ASK_PARAM_MAX = 2000;

/** The question the address carries, removed from it; null when there is none. */
export function takeAskParam(win: Pick<Window, 'location' | 'history'> = window): string | null {
  const url = new URL(win.location.href);
  const raw = url.searchParams.get('ask');
  if (raw === null) return null;
  url.searchParams.delete('ask');
  try {
    win.history.replaceState(win.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // An address that cannot be rewritten still asks once here.
  }
  const question = raw.trim().slice(0, ASK_PARAM_MAX);
  return question === '' ? null : question;
}
