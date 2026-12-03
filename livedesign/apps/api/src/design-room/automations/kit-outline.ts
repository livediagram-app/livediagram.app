// The design as a rule's run reads it (blueprint automations.md "The kit": outline, tabUrl): the platform's room
// outline (@liveworkspace/api-kit/room/automations/kit-outline: name, link, owner, tabs, the owner and the team's
// joined accounts) over livedesign's stored outline, its link and its accounts reads.
import type { ItemOutline } from '@liveworkspace/automations/item';
import {
  itemTabUrl,
  roomItemOutline,
  type OutlineReads,
} from '@liveworkspace/api-kit/room/automations/kit-outline';
import { designUrl as linkToDesign } from '../../accounts/push';
import { teamPeople } from '../../accounts/notify';
import { readParticipants } from '../../accounts/profiles';
import type { DesignEnv } from '../../types';
import { readDesignOutline } from '../design-content';

/** A link that opens the design in the editor. */
export const designUrl = (env: DesignEnv, designId: string): string => linkToDesign(env, designId);

/** A link that opens one of its tabs: the editor's own tab pin. */
export const designTabUrl = (env: DesignEnv, designId: string, tabId: string): string =>
  itemTabUrl(designUrl(env, designId), tabId);

const reads = (env: DesignEnv): OutlineReads => ({
  team: (teamId) => teamPeople(env, teamId),
  ownerName: async (ownerId) => (await readParticipants(env, [ownerId])).get(ownerId)?.name,
});

/** The outline, or one for a design not started (no name, no tabs, nobody). */
export async function designItemOutline(env: DesignEnv, designId: string): Promise<ItemOutline> {
  const outline = await readDesignOutline(env, designId);
  return roomItemOutline(outline, designUrl(env, designId), reads(env));
}
