'use client';

// The knowledgebase's page bound at the page tree's foot (docs/specs/030-knowledgebase/tiers.md): from 80% of the most
// one knowledgebase holds, the shared meter; at it, "This Knowledgebase holds 500 pages, the most one can." The bound
// is the same on every tier, so nothing is offered. An owner's pages over all their knowledgebases are not limited
// (owner, 2026-12-06). Nothing with Pro off.
import { pageCount, type TreePage } from '@liveknowledge/document';
import { Callout } from '@liveworkspace/ui/callout';
import { NEAR_LIMIT, UsageMeter } from '@liveworkspace/subscription-ui';
import { fullSentence } from '@/lib/knowledge-import/import-trim';
import { usePagesBound } from '@/lib/use-pages-bound';

const count = (n: number) => n.toLocaleString('en-US');

export function PageTreeLimit({ tabs }: { tabs: readonly TreePage[] }) {
  const used = pageCount(tabs);
  const bound = usePagesBound(used);
  if (!bound || used < bound.max * NEAR_LIMIT) return null;
  return (
    <div data-page-tree-limit="" className="flex flex-col gap-2 pb-2">
      <UsageMeter
        label="Pages"
        used={used}
        limit={bound.max}
        layout="stacked"
        words={`${count(used)} of ${count(bound.max)}`}
      />
      {used >= bound.max ? (
        <Callout tone="warning" role="status">
          {fullSentence(bound)}
        </Callout>
      ) : null}
    </div>
  );
}
