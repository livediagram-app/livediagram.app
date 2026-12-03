// The document's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text: one tab's, or every tab's under its name until the model's
// window is full) over the outline view the api already serves agents (docs/specs/024-agents/document-views.md).
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText } from '@liveworkspace/api-kit/room/automations/kit-text';
import { renderView } from '@livediagram/document-views';
import { getTab } from '../../db/tabs';
import type { DocumentEnv, TabDTO } from '../../types';
import { readDocumentTabs } from '../document-content';

function outlineOf(tab: TabDTO, tabIds: readonly string[]): string {
  const rendered = renderView({ view: 'outline' }, tab, {
    rev: tab.rev,
    tabIds: [...tabIds],
    selected: null,
  });
  return rendered.ok ? rendered.text : '';
}

/** One tab's outline, or the whole document's: each tab under its name, until the model's window is full. */
export const documentText = (
  env: DocumentEnv,
  documentId: string,
  tabId?: string,
): Promise<string> =>
  itemText<TabDTO>(
    {
      tabs: () => readDocumentTabs(env, documentId),
      tab: (id) => getTab(env, documentId, id),
      render: outlineOf,
      max: AI_SUMMARISE_TEXT_MAX,
    },
    tabId,
  );
