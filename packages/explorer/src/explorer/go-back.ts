// The Explorer header's Back (one-explorer.md "The way back"): it returns to wherever the person came from, the
// browser's Back, while there is somewhere to go back to; a page opened fresh (a pasted link, a new tab) has none, so
// it steps up to the level above instead, never off the site into nothing.

type NavigationLike = { canGoBack?: boolean };

/** Whether the browser's Back leads somewhere: a same-site page before this one (the Navigation API knows), or, where
 *  that API is missing or says no, a page that linked here with history behind it. */
export function canGoBack(win: Window = window): boolean {
  const nav = (win as Window & { navigation?: NavigationLike }).navigation;
  if (nav?.canGoBack) return true;
  return win.history.length > 1 && win.document.referrer !== '';
}

/** Back to where the person came from, or `fallback` (the level above) when nothing lies behind. */
export function goBack(fallback?: () => void, win: Window = window): void {
  if (canGoBack(win)) win.history.back();
  else fallback?.();
}
