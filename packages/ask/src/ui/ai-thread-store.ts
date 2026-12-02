// An app's AI conversations on its open item (liveplanner's Plan AI, livedesign's Model AI): one thread a key (a tab),
// kept while the editor is open (never saved), so closing the panel and coming back finds the thread as it was. A
// module store with listeners, as Ask's conversation is; each turn holds the instruction, the reply, what its changes
// did, and how many undo steps they took.
import type { AiKeyFailure } from '@liveworkspace/ai/key-failure';
import type { AiChangeLine } from './ai-turn-lines';

/** The most turns a thread keeps; the oldest go first. */
export const AI_THREAD_MAX = 30;

export type AiTurnView = {
  id: string;
  instruction: string;
  status: 'asking' | 'done' | 'failed' | 'stopped';
  reply: string;
  lines: AiChangeLine[];
  // Undo steps its changes took, and whether the turn's Undo has taken them back.
  steps: number;
  undone?: true;
  provider?: string;
  failure?: { message: string; aiKey: AiKeyFailure | null };
};

export type AiThread = readonly AiTurnView[];

export type AiThreads = {
  subscribe: (listener: () => void) => () => void;
  thread: (key: string) => AiThread;
  /** Starts a turn on `key`'s thread; answers its id. */
  start: (key: string, instruction: string) => string;
  /** Changes a turn; a turn no longer in the thread (cleared) is left alone. */
  update: (
    key: string,
    id: string,
    change: Partial<Omit<AiTurnView, 'id' | 'instruction'>>,
  ) => void;
  clear: (key: string) => void;
  /** For tests: every thread gone. */
  reset: () => void;
};

const EMPTY: AiThread = [];

/** One app's store of threads, by key. */
export function createAiThreads(): AiThreads {
  const threads = new Map<string, AiThread>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  let seq = 0;
  const thread = (key: string): AiThread => threads.get(key) ?? EMPTY;
  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    thread,
    start: (key, instruction) => {
      const id = `t${++seq}`;
      const turn: AiTurnView = {
        id,
        instruction,
        status: 'asking',
        reply: '',
        lines: [],
        steps: 0,
      };
      threads.set(key, [...thread(key), turn].slice(-AI_THREAD_MAX));
      notify();
      return id;
    },
    update: (key, id, change) => {
      const turns = thread(key);
      if (!turns.some((t) => t.id === id)) return;
      threads.set(
        key,
        turns.map((t) => (t.id === id ? { ...t, ...change } : t)),
      );
      notify();
    },
    clear: (key) => {
      if (!threads.has(key)) return;
      threads.delete(key);
      notify();
    },
    reset: () => {
      threads.clear();
      seq = 0;
      notify();
    },
  };
}
