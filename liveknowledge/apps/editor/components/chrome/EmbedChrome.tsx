'use client';

// The embed view's chrome (docs/specs/013-workspace/embeds.md "What renders"): the one EmbedChrome every app draws
// (@liveworkspace/workbench), bound to liveknowledge's name and its share view.

import {
  EmbedChrome as SharedEmbedChrome,
  type EmbedChromeTab,
} from '@liveworkspace/workbench/components/chrome/EmbedChrome';

export { OpenExternalIcon } from '@liveworkspace/workbench/components/chrome/EmbedChrome';

type EmbedChromeProps = {
  tabs: EmbedChromeTab[];
  activeId: string;
  onSelectTab: (id: string) => void;
  // The session's share code; the badge links to the full share view for the same code. Without one (a live
  // embed's frame) no badge is drawn, never a dead link.
  shareCode: string | null;
};

export function EmbedChrome({ shareCode, ...props }: EmbedChromeProps) {
  return (
    <SharedEmbedChrome
      {...props}
      appName="liveknowledge"
      openUrl={shareCode ? `/document/shared?s=${encodeURIComponent(shareCode)}` : null}
      menuLabel="Pages"
    />
  );
}
