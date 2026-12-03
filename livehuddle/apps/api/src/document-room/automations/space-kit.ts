// What the Space's room hands the item engine (blueprint automations.md "The kit";
// liveworkspace/docs/specs/018-automations/blueprints/item-engine.md "The kit"): livehuddle's kinds, how a run reads
// the Space, and how the shared steps and its own reach its snapshots, tabs, Suggestion Boxes, email and text; the
// index, AI and the room's own parts are the platform's (roomKitShared). Null while the room holds no Space (no env,
// no id), so the engine has nothing to run with.
import { AUTOMATIONS_TELEMETRY_CATEGORY, KINDS } from '@livehuddle/document/automations';
import { roomKitShared, type ItemRoomKit } from '@liveworkspace/automations/room';
import { appBaseUrl } from '../../email/client';
import { indexAppClient } from '../../index-service';
import { reportServerEvents } from '../../server-telemetry';
import type { DocumentRoom } from '../document-room';
import { addTemplateTab } from './kit-add-tab';
import { kitMail } from './kit-mail';
import { documentItemOutline, documentTabUrl } from './kit-outline';
import { kitSnapshots } from './kit-snapshots';
import { suggestionRunners } from './kit-suggestions';
import { documentText } from './kit-text';

export function spaceKit(room: DocumentRoom): ItemRoomKit | null {
  const env = room.roomEnv;
  const documentId = room.documentId;
  if (!env || !documentId) return null;
  return {
    kinds: KINDS,
    itemId: documentId,
    itemWord: KINDS.itemWord,
    category: AUTOMATIONS_TELEMETRY_CATEGORY,
    outline: () => documentItemOutline(env, documentId),
    tabUrl: (tabId) => documentTabUrl(env, documentId, tabId),
    snapshots: kitSnapshots(env, documentId),
    text: (tabId) => documentText(env, documentId, tabId),
    addTab: (template, name) => addTemplateTab(room, env, documentId, template, name),
    mail: kitMail(env, documentId),
    // Clear the Suggestion Box; Add a Tab from a Template is the shared step (`addTab` above).
    run: suggestionRunners(env, documentId),
    ...roomKitShared(room, {
      itemId: documentId,
      app: 'livehuddle',
      baseUrl: appBaseUrl(env),
      index: indexAppClient(env),
      env,
      telemetry: (events) => reportServerEvents(env, events),
    }),
  };
}
