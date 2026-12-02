'use client';

// The Embed element's live face in the four Embed File hosts (liveworkspace/docs/specs/004-index/live-embeds.md): the
// element's fields handed to LiveEmbedView, and its tab chip's write taken from the editor's LiveEmbedTabProvider, so
// a host's VideoView needs nothing more than the element.
import type { LiveItem, LiveTab } from '@liveworkspace/element-model/live-item';
import { useSetLivePoster, useSetLiveTab } from './live-embed-tab-context';
import { LiveEmbedView } from './LiveEmbedView';

export function LiveEmbedElement({
  element,
  hostName,
  canChoose,
  className,
}: {
  element: {
    id: string;
    liveItem?: LiveItem | undefined;
    liveName?: string | undefined;
    livePoster?: string | undefined;
    liveTab?: LiveTab | undefined;
    liveTabFixed?: true | undefined;
  };
  hostName: string;
  // An Editor on an unlocked embed: chooses the file, and keeps its tab.
  canChoose: boolean;
  className?: string;
}) {
  const setTab = useSetLiveTab();
  const setPoster = useSetLivePoster();
  const id = element.id;
  return (
    <LiveEmbedView
      liveItem={element.liveItem}
      liveName={element.liveName}
      livePoster={element.livePoster}
      liveTab={element.liveTab}
      liveTabFixed={element.liveTabFixed === true}
      onKeepTab={canChoose && setTab ? (tab, fixed) => setTab(id, tab, fixed) : undefined}
      onRefreshPoster={canChoose && setPoster ? (poster) => setPoster(id, poster) : undefined}
      hostName={hostName}
      canChoose={canChoose}
      {...(className !== undefined ? { className } : {})}
    />
  );
}
