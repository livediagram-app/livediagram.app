'use client';

// Whether this page is a live embed's frame kept on one tab (liveworkspace/docs/specs/004-index/live-embeds.md "A fixed
// tab"): each app's embed chrome then draws no tab switcher. The address never changes in the page's life, so the store
// never notifies; the server, and any page that is not such a frame, says no.
import { useSyncExternalStore } from 'react';
import { liveEmbedTabsFixed } from '../../lib/editor-surface';

const NEVER_CHANGES = () => () => {};
const fixedHere = () => liveEmbedTabsFixed(window.location.search);
const notFixed = () => false;

export function useLiveEmbedTabsFixed(): boolean {
  return useSyncExternalStore(NEVER_CHANGES, fixedHere, notFixed);
}
