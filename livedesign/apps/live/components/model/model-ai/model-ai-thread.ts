// Model AI's conversations (docs/specs/032-model/model-ai.md "The panel"): one a tab, kept while the design is open
// (never saved), so closing the panel, or going to another tab and back, finds the thread as it was. The store every
// app's AI shares (@liveworkspace/ask/ai-turns, liveplanner's Plan AI too).
import { createAiThreads, type AiTurnView } from '@liveworkspace/ask/ai-turns';

export type ModelAiTurnView = AiTurnView;

const store = createAiThreads();

export const subscribeModelAi = store.subscribe;
export const modelAiThread = store.thread;
/** Starts a turn on `tabId`'s thread; answers its id. */
export const startModelAiTurn = store.start;
/** Changes a turn; a turn no longer in the thread (cleared) is left alone. */
export const updateModelAiTurn = store.update;
export const clearModelAiThread = store.clear;
/** For tests: every thread gone. */
export const resetModelAiThreads = store.reset;
