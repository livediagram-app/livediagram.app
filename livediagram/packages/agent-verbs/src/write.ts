// One changeset write (docs/specs/015-api/blueprints/cli.md "Writes"): the shared write
// (@liveworkspace/agent-verbs/write), bound to this product's collection, CLI, read copies and changeset types.

import { createWrite, type WriteFlags } from '@liveworkspace/agent-verbs/write';
import {
  CHANGESET_SUMMARY_MAX,
  type ChangesetRequest,
  type ChangesetResponse,
} from '@livediagram/api-schema';
import { AGENT_PRODUCT } from './agent-product';
import { baseFromCopy, recordCopy } from './copies';
import type { VerbContext } from './define';

export { HELD_RETRY_INTERVAL_MS, type WriteFlags } from '@liveworkspace/agent-verbs/write';

const write = createWrite({
  product: AGENT_PRODUCT,
  baseFromCopy,
  recordCopy,
  summaryMax: CHANGESET_SUMMARY_MAX,
});

export const { writeFlags } = write;

type WriteTarget = { documentId: string; tabId: string; tabName: string; doc: string };

export function submitChangeset(
  ctx: VerbContext,
  target: WriteTarget,
  body: Pick<ChangesetRequest, 'operations' | 'replace'>,
  flags: WriteFlags,
): Promise<ChangesetResponse> {
  const { documentId: fileId, tabId, tabName, doc: ref } = target;
  return write.submitChangeset<ChangesetResponse>(
    ctx,
    { fileId, tabId, tabName, ref },
    body,
    flags,
  );
}

/** A changeset answer's text, headed by its notes (a replace drawn other than as asked), one `Note:` line each. */
export function answerText(response: Pick<ChangesetResponse, 'text' | 'notes'>): string {
  return [...(response.notes ?? []).map((note) => `Note: ${note}`), response.text].join('\n');
}
