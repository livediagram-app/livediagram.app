// The design's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text) over the `pages` view the api already serves agents
// (docs/specs/024-agents/pages-for-agents.md "Reading: the pages view"): each page (a frame: a logo, a wireframe
// screen, a photo) with its elements and their text. One tab's, or every tab's in order under its name, read a tab
// at a time and stopped once the model's window is full, so a design of many large tabs never holds more than one
// body.
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText, pagesWords } from '@liveworkspace/api-kit/room/automations/kit-text';
import { renderView } from '@livedesign/design-views';
import { getTab } from '../../db/tabs';
import type { DesignEnv, TabDTO } from '../../types';
import { readDesignTabs } from '../design-content';

function pagesOf(tab: TabDTO, tabIds: readonly string[]): string {
  const rendered = renderView({ view: 'pages' }, tab, {
    rev: tab.rev,
    tabIds: [...tabIds],
    selected: null,
  });
  return rendered.ok ? pagesWords(rendered.text) : '';
}

/** One tab's text, or the whole design's: each tab under its name, until the model's window is full. */
export const designText = (env: DesignEnv, designId: string, tabId?: string): Promise<string> =>
  itemText<TabDTO>(
    {
      tabs: () => readDesignTabs(env, designId),
      tab: (id) => getTab(env, designId, id),
      render: pagesOf,
      max: AI_SUMMARISE_TEXT_MAX,
    },
    tabId,
  );
