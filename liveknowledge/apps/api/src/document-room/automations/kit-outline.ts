// The document as a rule's run reads it (blueprint automations.md "The kit": outline, tabUrl): the platform's room
// outline (@liveworkspace/api-kit/room/automations/kit-outline: name, link, owner, tabs, the owner and the team's
// joined accounts) over liveknowledge' stored outline, its link and its accounts reads.
import type { ItemOutline } from '@liveworkspace/automations/item';
import {
  itemTabUrl,
  roomItemOutline,
  type OutlineReads,
} from '@liveworkspace/api-kit/room/automations/kit-outline';
import { documentUrl as linkToDocument } from '../../person/push';
import { teamPeople } from '../../person/notify';
import { getParticipants } from '../../person/profiles';
import type { DocumentEnv } from '../../types';
import { readDocumentOutline } from '../document-content';

/** A link that opens the document in the editor. */
export const documentUrl = (env: DocumentEnv, documentId: string): string =>
  linkToDocument(env, documentId);

/** A link that opens one of its tabs: the editor's own tab pin. */
export const documentTabUrl = (env: DocumentEnv, documentId: string, tabId: string): string =>
  itemTabUrl(documentUrl(env, documentId), tabId);

const reads = (env: DocumentEnv): OutlineReads => ({
  team: (teamId) => teamPeople(env, teamId),
  ownerName: async (ownerId) => (await getParticipants(env, [ownerId])).get(ownerId)?.name,
});

/** The outline, or one for a document not started (no name, no tabs, nobody). */
export async function documentItemOutline(
  env: DocumentEnv,
  documentId: string,
): Promise<ItemOutline> {
  const outline = await readDocumentOutline(env, documentId);
  return roomItemOutline(outline, documentUrl(env, documentId), reads(env));
}
