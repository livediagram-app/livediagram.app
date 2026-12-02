'use client';

// One Plan AI turn (docs/specs/026-plan/plan-ai.md "The panel"): what was asked, the answer, the list of what its
// changes did (a tick for each made, a warning for the one that couldn't be), who answered, and the turn's Undo. The
// turn every app's AI shows (@liveworkspace/ask/ai-turn-views), its hooks `data-plan-ai-*`.
import { AiTurn } from '@liveworkspace/ask/ai-turn-views';
import type { PlanAiTurnView } from './plan-ai-thread';

export function PlanAiTurn(props: {
  turn: PlanAiTurnView;
  answered: string | null;
  canUndo: boolean;
  onUndo: () => void;
  onAskAgain: () => void;
}) {
  return <AiTurn marker="plan-ai" {...props} />;
}
