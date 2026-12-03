// The document's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text) over the `pages` view the api already serves agents
// (docs/specs/024-agents/pages-for-agents.md "Reading: the pages view"): each page's text, and each article as the
// Markdown write_article takes. One tab's, or every tab's in order under its name, read a tab at a time and stopped
// once the model's window is full, so a document of many large tabs never holds more than one body.
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText, pagesWords } from '@liveworkspace/api-kit/room/automations/kit-text';
import { renderView } from '@liveknowledge/document-views';
import { getTab } from '../../db/tabs';
import type { DocumentEnv, TabDTO } from '../../types';
import { readDocumentTabs } from '../document-content';

function pagesOf(tab: TabDTO, tabIds: readonly string[]): string {
  const rendered = renderView({ view: 'pages' }, tab, {
    rev: tab.rev,
    tabIds: [...tabIds],
    selected: null,
  });
  return rendered.ok ? pagesWords(rendered.text) : '';
}

/** One tab's text, or the whole document's: each tab under its name, until the model's window is full. */
export const documentText = (
  env: DocumentEnv,
  documentId: string,
  tabId?: string,
): Promise<string> =>
  itemText<TabDTO>(
    {
      tabs: () => readDocumentTabs(env, documentId),
      tab: (id) => getTab(env, documentId, id),
      render: pagesOf,
      max: AI_SUMMARISE_TEXT_MAX,
    },
    tabId,
  );
