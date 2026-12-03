// liveknowledge' own steps as a rule runs them (docs/specs/013-workspace/automations.md "Steps of its own"; blueprint
// automations.md "The kit"): Name This Version and Restore a Version, the platform's version steps
// (@liveworkspace/automations/room version-steps.ts) over liveknowledge' kinds and its routes' own paths: Name through
// versions/name-current.ts, Restore through versions/restore.ts restoreVersion (one changeset by Automation, the
// content it replaces kept first so it can be undone, the room's ops relayed). And `owns`: which versions a rule
// names are still named versions, for the Rules list.
import { truncateName } from '@liveknowledge/document';
import { VERSION_NAMED_MAX } from '@liveknowledge/api-schema';
import {
  NAME_VERSION_STEP,
  RESTORE_VERSION_STEP,
  VERSION_REF,
} from '@liveknowledge/document/automations';
import {
  namedVersionsOf as itemNamedVersionsOf,
  namesFullWords as namesFullWordsOf,
  versionStepRunners,
  type ItemActionRunner,
} from '@liveworkspace/automations/room';
import { getDocument, getVersion } from '../../db';
import type { DocumentEnv } from '../../types';
import { nameCurrentVersion } from '../../versions/name-current';
import { restoreVersion } from '../../versions/restore';

export { VERSION_GONE } from '@liveworkspace/automations/room';
export const namesFullWords = namesFullWordsOf(VERSION_NAMED_MAX);

/** The two steps' runners, by kind. */
export const versionRunners = (
  env: DocumentEnv,
  documentId: string,
): Readonly<Record<string, ItemActionRunner>> =>
  versionStepRunners({
    kinds: {
      nameStep: NAME_VERSION_STEP,
      restoreStep: RESTORE_VERSION_STEP,
      refField: VERSION_REF.field,
    },
    namedMax: VERSION_NAMED_MAX,
    truncateName,
    nameCurrent: (input) => nameCurrentVersion(env, { documentId, ...input }),
    readDocument: () => getDocument(env, documentId),
    readVersion: (tabId, versionId) => getVersion(env, tabId, versionId),
    versionName: (version) => version.summary.name,
    restore: (input) => restoreVersion({ env, ...input, tokenId: null }),
  });

/** Which of `ids` are still named versions of the document's tabs (the kit's `owns`, for `version`). */
export const namedVersionsOf = (
  env: DocumentEnv,
  ids: readonly string[],
): Promise<ReadonlySet<string>> => itemNamedVersionsOf(env.DOCUMENT_DB, ids);
