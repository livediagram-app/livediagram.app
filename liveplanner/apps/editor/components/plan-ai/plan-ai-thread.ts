// Plan AI's conversations (docs/specs/026-plan/plan-ai.md "The panel"): one a tab, kept while the editor is open (never
// saved), so closing the panel and coming back finds the thread as it was. The store is the one every app's AI shares
// (@liveworkspace/ask/ai-turns, livedesign's Model AI too); each turn holds the instruction, the reply, what its
// changes did, and how many undo steps they took.
import { AI_THREAD_MAX, createAiThreads, type AiTurnView } from '@liveworkspace/ask/ai-turns';

/** The most turns a tab's thread keeps; the oldest go first. */
export const PLAN_AI_THREAD_MAX = AI_THREAD_MAX;

export type PlanAiTurnView = AiTurnView;

const store = createAiThreads();

export const subscribePlanAi = store.subscribe;
export const planAiThread = store.thread;
/** Starts a turn on `tabId`'s thread; answers its id. */
export const startPlanAiTurn = store.start;
/** Changes a turn; a turn no longer in the thread (cleared) is left alone. */
export const updatePlanAiTurn = store.update;
export const clearPlanAiThread = store.clear;
/** For tests: every thread gone. */
export const resetPlanAiThreads = store.reset;
