// New document in a workspace frame (docs/specs/013-workspace/workbench-embeds.md "What renders", blueprint "New
// document in place", WB58): never the /new wizard. The wizard's href says where and what (`folder`, `team`,
// `template`); the place the frame shows fills in where it says nothing, a folder view its folder and a team page its
// team. The document is made as /new makes it (lib/new-document-content.ts) and opened in the frame.
import { CREATION_INTENT } from '@liveknowledge/api-schema';
import { untitledNameForTemplate, type TemplateKind } from '@liveknowledge/templates';
import { apiCreateDocument } from '@/lib/api-client';
import { NEW_DOCUMENT_THEME_ID, newDocumentContent } from '@/lib/new-document-content';
import { newDocumentKind, newDocumentStructure } from '@/lib/new-document-params';
import { queueStructurePick } from '@/components/start/knowledgebase-start';
import { offerWelcome } from '@/lib/knowledge-welcome/welcome-offer';
import type { WorkspacePlace } from '@/lib/workbench/workspace-place';

type CreateInPlace = {
  // A folder; `null` the root chosen on purpose; `undefined` no choice, where a default folder may answer.
  folderId: string | null | undefined;
  teamId: string | null;
  // The template the href names; null makes a blank that opens on the editor's start, with the templates.
  templateKind: TemplateKind | null;
  // The structure the href names (`?structure=<id>`), picked on that start at once; null for none.
  structure: string | null;
};

export function createInPlaceOf(
  href: string,
  origin: string,
  place: WorkspacePlace,
): CreateInPlace {
  const search = new URL(href, origin).searchParams;
  const templateKind = newDocumentKind(search.toString());
  const structure = newDocumentStructure(search.toString());
  const folder = search.get('folder');
  const team = search.get('team');
  if (folder || team)
    return { folderId: folder ?? undefined, teamId: team, templateKind, structure };
  if (place.kind === 'explorer' && place.node.kind === 'folder')
    return { folderId: place.node.id, teamId: null, templateKind, structure };
  if (place.kind === 'explorer' && place.node.kind === 'team')
    return { folderId: null, teamId: place.node.id, templateKind, structure };
  return { folderId: undefined, teamId: null, templateKind, structure };
}

// Makes the document and answers its id; throws when the api refuses or cannot be reached.
export async function createDocumentInPlace(
  ownerId: string,
  request: CreateInPlace,
): Promise<string> {
  const { templateKind } = request;
  const documentId = crypto.randomUUID();
  const tabId = crypto.randomUUID();
  const { tabs, tab } = await newDocumentContent({
    templateKind,
    themeId: NEW_DOCUMENT_THEME_ID,
    tabId,
    // No template asked for: the editor opens on its start, where the templates are.
    templateChosen: templateKind !== null,
  });
  await apiCreateDocument(ownerId, {
    id: documentId,
    name: untitledNameForTemplate(templateKind),
    tabs: tabs ?? [tab],
    teamId: request.teamId,
    folderId: request.folderId,
    intent: CREATION_INTENT,
  });
  // A structure asked for waits on the new knowledgebase's start, which picks it once the editor opens it
  // (docs/specs/007-editor/new-document-route.md "The other parameters").
  if (request.structure) queueStructurePick(tabId, request.structure);
  // Its creator is welcomed once it opens (docs/specs/030-knowledgebase/welcome-wizard.md).
  offerWelcome(documentId);
  return documentId;
}
