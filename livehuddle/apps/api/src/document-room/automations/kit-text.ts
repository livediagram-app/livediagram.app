// The Space's text for Summarise with AI (blueprint automations.md "The kit": text;
// liveworkspace/docs/specs/018-automations/automations.md "AI"): the platform's room text
// (@liveworkspace/api-kit/room/automations/kit-text: one tab's, or every tab's under its name until the model's
// window is full) over the outline view the api already serves agents (docs/specs/024-agents/document-views.md). The
// Suggestion Box's notes are never read here: they reach no tab, API or agent read
// (docs/specs/009-elements/team-pieces.md "Suggestion Box").
import { AI_SUMMARISE_TEXT_MAX } from '@liveworkspace/automations/item';
import { itemText } from '@liveworkspace/api-kit/room/automations/kit-text';
import { renderView } from '@livehuddle/document-views';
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

/** One tab's outline, or the whole Space's: each tab under its name, until the model's window is full. */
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
