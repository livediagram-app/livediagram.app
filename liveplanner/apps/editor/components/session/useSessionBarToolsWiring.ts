'use client';

// The cluster's side of the tab's tools in a Session tab's action bar (docs/specs/026-plan/session-tabs.md "The action
// bar"): CanvasChrome offers AI (everyone who sees the cluster) and Style (when it has the Theme & Canvas handler, an
// Editor's) on a Session tab outside Zen, and learns whether a bar has taken them, so it leaves them out. Publishing
// after each render is three comparisons; only a change in the offer re-renders the bar.
import { useEffect } from 'react';
import {
  NO_SESSION_BAR_TOOLS,
  publishSessionBarTools,
  useSessionBarClaimed,
} from './session-bar-tools';

export function useSessionBarToolsWiring({
  on,
  aiOpen,
  onAi,
  onStyle,
}: {
  // A Session tab is open and the cluster shows its tools (not in Zen).
  on: boolean;
  aiOpen: boolean;
  onAi: (button: HTMLElement) => void;
  onStyle: (() => void) | undefined;
}): boolean {
  const claimed = useSessionBarClaimed();
  useEffect(() => {
    publishSessionBarTools(
      on ? { ai: true, aiOpen, style: !!onStyle } : NO_SESSION_BAR_TOOLS,
      on ? { ai: onAi, style: onStyle } : {},
    );
  });
  // Leaving the editor takes the offer with it.
  useEffect(() => () => publishSessionBarTools(NO_SESSION_BAR_TOOLS, {}), []);
  return on && claimed;
}
