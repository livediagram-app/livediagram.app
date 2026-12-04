// livehuddle's side of the liveworkspace Community service (liveworkspace/docs/specs/007-community/community.md; docs/specs/025-community/
// community.md): the shared app client (@liveworkspace/community/app) bound to this app. The posts, likes,
// copies and reports live there; each canvas keeps its own post's link (document-room/community-post.ts), and tells
// the service what only it knows: who may publish, where its canvas stands, and who copied it.

import { communityAppClient, type CommunityAppCall } from '@liveworkspace/community/app';
import { COMMUNITY_APP } from '@livehuddle/api-schema';
import type { Env } from './types';

export { communityServiceConfigured } from '@liveworkspace/community/app';
export { COMMUNITY_APP };

const client = communityAppClient(COMMUNITY_APP);

export const communityService = (env: Env, path: string, init?: CommunityAppCall) =>
  client.call(env, path, init);
export const countCommunityCopy = (env: Env, documentId: string, copierId: string, ip: string) =>
  client.countCopy(env, documentId, copierId, ip);
export const forgetCommunityCopier = (env: Env, ownerId: string) =>
  client.forgetCopier(env, ownerId);
export const mergeCommunityCopier = (env: Env, fromId: string, toId: string) =>
  client.mergeCopier(env, fromId, toId);
