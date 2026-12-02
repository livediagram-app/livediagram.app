'use client';

// A Model AI turn (docs/specs/032-model/model-ai.md "What it may change"; blueprint model-ai.md "The editor"): the
// model in focus read as sent, the instruction and the last few turns posted, and an Editor's answered change made on
// the model as it is when it comes back, its letters drawn first, as one edit: one undo step. A Participant's or a
// Viewer's turn changes nothing; Stop drops the answer unread. The turn's Undo presses the editor's Undo once, only
// while it is the newest turn.
import { useCallback, useEffect, useRef } from 'react';
import { AiRefusal, replyShown, type AiChangeLine } from '@liveworkspace/ask/ai-turns';
import {
  MODEL_AI_INSTRUCTION_MAX,
  MODEL_AI_MODEL_MAX,
  MODEL_AI_TURNS_MAX,
  MODEL_AI_TURN_REPLY_MAX,
  MODEL_AI_WORDS,
  modelAiLines,
  modelAiModel,
  type ModelAiChange,
  type ModelAiRole,
} from '@livedesign/api-schema';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { track } from '@/lib/telemetry';
import { askModelAi } from './model-ai-client';
import { madeModel, withLetters, type DrawLetters } from './model-ai-apply';
import {
  clearModelAiThread,
  modelAiThread,
  startModelAiTurn,
  updateModelAiTurn,
} from './model-ai-thread';

export type ModelAiRunOptions = {
  view: ModelEditorView;
  role: ModelAiRole;
  ownerId: string;
  designId: string;
  teamId: string | null;
  builtIn: boolean;
  // The editor's Undo, pressed once by a turn's Undo.
  onUndo: () => void;
  // A text part's letters (lib/model-editor/text-outline.ts), handed in so the run stays testable.
  draw: DrawLetters;
};

const failed = (message: string) => ({
  status: 'failed' as const,
  failure: { message, aiKey: null },
});

/** The change made on the model as it is now, as one edit: its lines and steps, or null once stopped. Nothing is made
 *  when the page moved on, is locked, or its model changed while the letters were drawn. */
async function makeChange(
  live: { readonly current: ModelAiRunOptions },
  change: ModelAiChange,
  tabId: string,
  pageId: string,
  signal: AbortSignal,
): Promise<{ lines: AiChangeLine[]; steps: number } | null> {
  const movedOn = { lines: [{ text: MODEL_AI_WORDS.movedOn, ok: false }], steps: 0 };
  const at = () => live.current.view;
  if (at().tabId !== tabId || at().focusId !== pageId || !at().model) return movedOn;
  if (!at().canEdit) return { lines: [{ text: MODEL_AI_WORDS.locked, ok: false }], steps: 0 };
  const before = at().model!;
  const { model: made, lost } = madeModel(before, change);
  const next = await withLetters(made, live.current.draw);
  if (signal.aborted) return null;
  const lines: AiChangeLine[] = modelAiLines(before, next);
  let steps = 0;
  if (lines.length) {
    const now = at();
    if (now.tabId !== tabId || now.focusId !== pageId) return movedOn;
    // One edit, made only on the model the change was worked out on (a peer's or an undo's change meanwhile wins).
    let applied = false;
    now.edit((m) => {
      if (m !== before) return null;
      applied = true;
      return next;
    }, 'ModelAi');
    if (!applied) return movedOn;
    steps = 1;
  }
  if (lost) lines.push({ text: MODEL_AI_WORDS.drawingsLost(lost), ok: false });
  return { lines, steps };
}

export function useModelAiRun(opts: ModelAiRunOptions): {
  ask: (instruction: string) => boolean;
  stop: () => void;
  undo: (turnId: string) => void;
  clear: () => void;
} {
  const live = useRef(opts);
  useEffect(() => {
    live.current = opts;
  });
  const running = useRef<{ tabId: string; turnId: string; abort: AbortController } | null>(null);

  const ask = useCallback((raw: string): boolean => {
    const o = live.current;
    const instruction = raw.trim().slice(0, MODEL_AI_INSTRUCTION_MAX);
    if (!instruction || running.current) return false;
    const { tabId, focusId: pageId, model } = o.view;
    const turns = modelAiThread(tabId)
      .filter((t) => t.status === 'done')
      .slice(-MODEL_AI_TURNS_MAX)
      .map((t) => ({
        instruction: t.instruction,
        reply: t.reply.slice(0, MODEL_AI_TURN_REPLY_MAX),
      }));
    const turnId = startModelAiTurn(tabId, instruction);
    track('UI', 'Used', 'ModelAi');
    if (!o.view.hasModelPage || !pageId || !model) {
      updateModelAiTurn(tabId, turnId, failed(MODEL_AI_WORDS.loading));
      return true;
    }
    const sent = modelAiModel(model);
    if (JSON.stringify(sent).length > MODEL_AI_MODEL_MAX) {
      updateModelAiTurn(tabId, turnId, failed(MODEL_AI_WORDS.tooBig));
      return true;
    }
    const abort = new AbortController();
    running.current = { tabId, turnId, abort };
    void (async () => {
      try {
        const answer = await askModelAi(
          o.ownerId,
          {
            designId: o.designId,
            instruction,
            model: sent,
            ...(turns.length ? { turns } : {}),
            ...(o.teamId ? { teamId: o.teamId } : {}),
            ...(o.builtIn ? { ai: 'built-in' as const } : {}),
          },
          abort.signal,
        );
        if (abort.signal.aborted) return;
        const lines: AiChangeLine[] = [];
        let steps = 0;
        const editor = answer.role === 'edit' && live.current.role === 'edit';
        if (answer.change && editor) {
          const made = await makeChange(live, answer.change, tabId, pageId, abort.signal);
          if (made === null) return;
          lines.push(...made.lines);
          steps = made.steps;
        } else if (answer.dropped || answer.change) {
          lines.push({ text: MODEL_AI_WORDS.editorOnly, ok: false });
        }
        updateModelAiTurn(tabId, turnId, {
          status: 'done',
          // Never words that claim a change that wasn't made.
          reply: replyShown(answer.reply, lines),
          lines,
          steps,
          provider: answer.provider,
        });
      } catch (e) {
        if (abort.signal.aborted) return;
        updateModelAiTurn(tabId, turnId, {
          status: 'failed',
          failure:
            e instanceof AiRefusal
              ? { message: e.message, aiKey: e.aiKey }
              : {
                  message: e instanceof TypeError ? MODEL_AI_WORDS.offline : MODEL_AI_WORDS.failed,
                  aiKey: null,
                },
        });
      } finally {
        if (running.current?.turnId === turnId) running.current = null;
      }
    })();
    return true;
  }, []);

  const stop = useCallback(() => {
    const run = running.current;
    if (!run) return;
    running.current = null;
    run.abort.abort();
    updateModelAiTurn(run.tabId, run.turnId, { status: 'stopped' });
  }, []);

  const undo = useCallback((turnId: string) => {
    const tabId = live.current.view.tabId;
    const turns = modelAiThread(tabId);
    const turn = turns[turns.length - 1];
    if (!turn || turn.id !== turnId || turn.undone || turn.steps === 0) return;
    live.current.onUndo();
    updateModelAiTurn(tabId, turnId, { undone: true });
    track('UI', 'Undone', 'ModelAi');
  }, []);

  const clear = useCallback(() => {
    if (running.current) return;
    clearModelAiThread(live.current.view.tabId);
  }, []);

  return { ask, stop, undo, clear };
}
