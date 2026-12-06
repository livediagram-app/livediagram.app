'use client';

// Send to Plan on a multi-selection's toolbar (docs/specs/013-workspace/send-to-plan.md "A selection of several",
// make-plan-cards.md "Where"): one entry, not two (Work Tracker 1594). Two or more shapes or stickies with words open
// Make Plan Cards' preview read from the selection, where arrows, lanes and dates count and One Card with a Checklist
// is a choice; anything less keeps the shared Send to Plan button and its picker. livediagram's own: every other app's
// selection keeps the shared button unchanged.
import type { Element } from '@livediagram/document';
import { HoverCard } from '@livediagram/ui';
import { SendToPlanButton } from '@liveworkspace/workbench/components/send-to-plan/SendToPlanButton';
import { SendToPlanMenuIcon } from '@liveworkspace/workbench/components/send-to-plan/send-menu-item';
import { canMakePlanCards, openMakePlanCards } from '@/lib/plan-cards/make-entry';
import { countPlanShapes } from '@/lib/plan-cards/read-shapes';

export function SelectionSendToPlanButton({
  elements,
  className,
}: {
  elements: readonly Element[];
  // The toolbar's own button classes.
  className: string;
}) {
  // countPlanShapes stops at the second shape, so a large selection costs two hits, not a walk.
  if (!canMakePlanCards() || countPlanShapes(elements, 2) < 2)
    return <SendToPlanButton elements={elements} className={className} />;
  return (
    <HoverCard
      title="Send to Plan"
      description="Make cards in liveplanner from these, arrows as Blocked By."
    >
      <button
        type="button"
        onClick={() => openMakePlanCards({ only: elements.map((e) => e.id) })}
        aria-label="Send selected elements to a plan"
        data-send-to-plan=""
        className={className}
      >
        <SendToPlanMenuIcon size={14} />
      </button>
    </HoverCard>
  );
}
