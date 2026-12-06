'use client';

// An import over what the knowledgebase holds, with Pro on (docs/specs/030-knowledgebase/tiers.md "Import over the
// limit"): the amber notice that says how many fit and what is left out. The bound is the knowledgebase's own, the
// same on every tier, so there is nothing to upgrade.
import { Callout } from '@liveworkspace/ui/callout';
import {
  fullSentence,
  trimmedToast,
  trimOffer,
  type PagesBound,
} from '@/lib/knowledge-import/import-trim';

export function ImportTrimNotice({
  found,
  room,
  bound,
}: {
  found: number;
  room: number;
  bound: PagesBound;
}) {
  if (room <= 0)
    return (
      <Callout tone="warning" role="status" title="This Knowledgebase Is Full">
        {fullSentence(bound)}
      </Callout>
    );
  const offer = trimOffer(found, room, bound);
  return (
    <div data-import-trim="">
      <Callout tone="warning" role="status" title={offer.title}>
        {offer.detail}
      </Callout>
    </div>
  );
}

/** The finished import's note when pages were left out: what was imported. */
export function ImportTrimmedNote({ imported, leftOut }: { imported: number; leftOut: number }) {
  if (leftOut <= 0) return null;
  return (
    <div data-import-trimmed="">
      <Callout tone="warning" role="status">
        {trimmedToast(imported, leftOut)}
      </Callout>
    </div>
  );
}
