// An Embed File in a Dashboard slot (docs/specs/013-workspace/embeds.md "Embed File on a Dashboard", Work Tracker
// 1375): another app's file shown live and read-only, its link and snapshot kept on the slot's content as the canvas
// apps keep them on their Embed element (@liveworkspace/element-model live-item.ts). Empty until an Editor chooses.
import {
  isLiveItem,
  isLiveName,
  isLivePoster,
  isLiveTab,
  isLiveTabFixed,
  type LiveItem,
  type LiveTab,
} from '@liveworkspace/element-model/live-item';

export type DashboardEmbedContent = {
  type: 'embed';
  liveItem?: LiveItem;
  liveName?: string;
  livePoster?: string;
  // The tab the frame opens on, and whether readers stay on it (live-embeds.md "Choosing a tab"); Fixed only with a tab.
  liveTab?: LiveTab;
  liveTabFixed?: true;
};

/** A stored Embed File, read safely: a field that fails its guard is dropped, never the slot. */
export function readDashboardEmbed(c: Record<string, unknown>): DashboardEmbedContent | undefined {
  if (c['type'] !== 'embed') return undefined;
  const item = c['liveItem'];
  return {
    type: 'embed',
    ...(isLiveItem(item) ? { liveItem: { app: item.app, itemId: item.itemId } } : {}),
    ...(isLiveName(c['liveName']) ? { liveName: c['liveName'] } : {}),
    ...(isLivePoster(c['livePoster']) ? { livePoster: c['livePoster'] } : {}),
    ...(isLiveTab(c['liveTab'])
      ? {
          liveTab: { id: c['liveTab'].id, name: c['liveTab'].name },
          ...(isLiveTabFixed(c['liveTabFixed']) ? { liveTabFixed: true as const } : {}),
        }
      : {}),
  };
}

/** The slot's content once a file is chosen: its link, fresh snapshot and chosen tab, any earlier poster gone. */
export function dashboardEmbedOf(choice: {
  liveItem: LiveItem;
  liveName: string;
  livePoster?: string;
  liveTab?: LiveTab;
  liveTabFixed?: true;
}): DashboardEmbedContent {
  return {
    type: 'embed',
    liveItem: choice.liveItem,
    liveName: choice.liveName,
    ...(choice.livePoster ? { livePoster: choice.livePoster } : {}),
    ...(choice.liveTab
      ? {
          liveTab: choice.liveTab,
          ...(choice.liveTabFixed ? { liveTabFixed: true as const } : {}),
        }
      : {}),
  };
}

/** The embed at another tab of its file (the tab chip): the tab and Fixed alone change; null is the whole file. */
export function dashboardEmbedAtTab(
  embed: DashboardEmbedContent,
  tab: LiveTab | null,
  fixed: boolean,
): DashboardEmbedContent {
  const { liveTab: _tab, liveTabFixed: _fixed, ...rest } = embed;
  if (!tab) return rest;
  return { ...rest, liveTab: tab, ...(fixed ? { liveTabFixed: true as const } : {}) };
}
