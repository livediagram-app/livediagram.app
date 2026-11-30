// The live-embed chooser's example link and search words (live-embeds.md "Making one"): a host that offers one app
// (a livehuddle Diagram Board) shows that app's own share link and names its kind; one offering every app keeps
// the general words.
import { APP_ITEMS } from '@liveworkspace/sites';
import type { LiveEmbedApp } from '@liveworkspace/element-model/live-item';

export function chooserHints(
  apps: readonly LiveEmbedApp[],
  kindWord: string,
): { linkExample: string; searchHint: string } {
  const only = apps.length === 1 ? apps[0] : undefined;
  if (!only)
    return {
      linkExample: 'https://www.liveplanner.app/project/shared?s=…',
      searchHint: 'Find a file in any app',
    };
  const { site, sharePath } = APP_ITEMS[only];
  return { linkExample: `https://www.${site}${sharePath}…`, searchHint: `Find a ${kindWord}` };
}
