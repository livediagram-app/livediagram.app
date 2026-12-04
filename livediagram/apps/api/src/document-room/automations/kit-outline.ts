// The document as a rule's run reads it (blueprint automations.md "The kit": outline, tabUrl): the platform's room
// outline (@liveworkspace/api-kit/room/automations/kit-outline: name, link, owner, tabs, the owner and the team's
// joined accounts) over livediagram's stored outline, its link and its accounts reads.
import { documentPath } from '@livediagram/api-schema';
import type { ItemOutline } from '@liveworkspace/automations/item';
import {
  itemTabUrl,
  roomItemOutline,
  type OutlineReads,
} from '@liveworkspace/api-kit/room/automations/kit-outline';
import { appBaseUrl } from '../../email/client';
import { getParticipants } from '../../liveworkspace/profiles';
import { teamPeople } from '../../liveworkspace/team-people';
import type { DocumentEnv } from '../../types';
import { readDocumentOutline } from '../document-content';

/** A link that opens the document in the editor. */
export const documentUrl = (env: DocumentEnv, documentId: string): string =>
  `${appBaseUrl(env)}${documentPath(documentId)}`;

/** A link that opens one of its tabs: the editor's own tab pin (apps/editor lib/collab-deep-link.ts). */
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
