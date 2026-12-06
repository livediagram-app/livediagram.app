// Make Plan Cards' glyph (docs/specs/013-workspace/make-plan-cards.md "Where"): the tab menu's row. A selection reaches
// the preview through Send to Plan (SelectionSendToPlanButton), which wears liveplanner's mark instead.
import { lucideGlyph } from '@livediagram/ui';
import { lucideWorkflow } from '@liveworkspace/icons/lucide';

export const MakePlanCardsIcon = lucideGlyph(lucideWorkflow, 16);
