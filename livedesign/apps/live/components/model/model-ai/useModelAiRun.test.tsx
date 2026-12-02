// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRefusal, AI_NONE_MADE, AI_SOME_MADE } from '@liveworkspace/ask/ai-turns';
import {
  MODEL_AI_MODEL_MAX,
  MODEL_AI_WORDS,
  type ModelAiResponse,
  type ModelAiRole,
} from '@livedesign/api-schema';
import type { Model, Part } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelView } from '../model-view-test-utils';
import {
  clearModelAiThread,
  modelAiThread,
  resetModelAiThreads,
  startModelAiTurn,
  updateModelAiTurn,
} from './model-ai-thread';
import { useModelAiRun } from './useModelAiRun';

// A Model AI turn, for each role (docs/specs/032-model/model-ai.md "Share roles", "What it may change"): an Editor's
// change is made as one edit, a Participant's and a Viewer's never are; a locked or moved-on page, Stop, Undo and a
// refusal.

const asked = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('./model-ai-client', () => ({ askModelAi: asked.fn }));
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({ track: (...a: string[]) => tracked.push(a.join('·')) }));

afterEach(() => {
  resetModelAiThreads();
  asked.fn.mockReset();
  tracked.length = 0;
});

const base = (over: Partial<Part> = {}): Part => ({
  id: 'base',
  shape: 'box',
  size: [60, 40, 4],
  at: [0, 0, 0],
  colour: '#3b82f6',
  ...over,
});
const hook: Part = { ...base(), id: 'hook', shape: 'torus', at: [0, 0, 4], thickness: 3 };
const LETTERS = { contours: [[[0, 0] as [number, number]]], fill: 'nonzero' as const };

const answer = (over: Partial<ModelAiResponse> = {}): ModelAiResponse => ({
  reply: 'Added a hook.',
  change: { parts: [base(), hook] },
  dropped: false,
  provider: 'built-in',
  role: 'edit',
  ...over,
});

function setup(role: ModelAiRole = 'edit', opts: { view?: ModelEditorView; teamId?: string } = {}) {
  const made = modelView([base()], role === 'edit');
  const view = opts.view ?? made.view;
  const onUndo = vi.fn();
  const draw = vi.fn(async () => LETTERS);
  const hooked = renderHook(
    (props: { view: ModelEditorView }) =>
      useModelAiRun({
        view: props.view,
        role,
        ownerId: 'u1',
        designId: 'd1',
        teamId: opts.teamId ?? null,
        builtIn: true,
        onUndo,
        draw,
      }),
    { initialProps: { view } },
  );
  return { ...hooked, ...made, onUndo, draw };
}

const newest = () => modelAiThread('t1').at(-1)!;
const settled = () => waitFor(() => expect(newest().status).not.toBe('asking'));

describe('an Editor’s turn', () => {
  it('sends the model as sent and the turns, and makes the change as one edit', async () => {
    asked.fn.mockResolvedValue(answer());
    const { result, box, edit } = setup('edit', { teamId: 'team_1' });
    updateModelAiTurn('t1', startModelAiTurn('t1', 'Earlier'), { status: 'done', reply: 'Hi.' });
    startModelAiTurn('t1', 'Failed one');
    updateModelAiTurn('t1', modelAiThread('t1').at(-1)!.id, { status: 'failed' });
    act(() => void result.current.ask('  Add a hook  '));
    await settled();
    const [ownerId, body] = asked.fn.mock.calls[0]! as [string, Record<string, unknown>];
    expect(ownerId).toBe('u1');
    expect(body).toMatchObject({
      designId: 'd1',
      instruction: 'Add a hook',
      model: { plate: 'bambu', parts: [base()] },
      turns: [{ instruction: 'Earlier', reply: 'Hi.' }],
      teamId: 'team_1',
      ai: 'built-in',
    });
    expect(edit).toHaveBeenCalledTimes(1);
    expect(edit.mock.calls[0]![1]).toBe('ModelAi');
    expect(box.model.parts.map((p) => p.id)).toEqual(['base', 'hook']);
    expect(newest()).toMatchObject({
      status: 'done',
      reply: 'Added a hook.',
      steps: 1,
      provider: 'built-in',
      lines: [{ text: 'Added Torus', ok: true }],
    });
    expect(tracked).toEqual(['UI·Used·ModelAi']);
  });

  it('answers a question with words alone, and a change that leaves the model as it was with no edit', async () => {
    asked.fn.mockResolvedValueOnce(answer({ reply: '60 mm.', change: null }));
    const { result, edit } = setup();
    act(() => void result.current.ask('How wide?'));
    await settled();
    expect(newest()).toMatchObject({ reply: '60 mm.', lines: [], steps: 0 });
    asked.fn.mockResolvedValueOnce(answer({ reply: 'Kept it.', change: { parts: [base()] } }));
    act(() => void result.current.ask('Keep it'));
    await settled();
    expect(newest()).toMatchObject({ reply: 'Kept it.', lines: [], steps: 0 });
    expect(edit).not.toHaveBeenCalled();
  });

  it('draws text letters before the one edit, and says a drawing it could not keep', async () => {
    asked.fn.mockResolvedValue(
      answer({
        change: {
          parts: [
            base(),
            { ...base(), id: 'tm', shape: 'text', text: 'TM' },
            { ...base(), id: 'lost', shape: 'outline' },
          ],
        },
      }),
    );
    const { result, box, draw, edit } = setup();
    act(() => void result.current.ask('Put my initials on the front'));
    await settled();
    expect(draw).toHaveBeenCalledWith('TM', undefined);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(box.model.parts[1]!.outline).toBe(LETTERS);
    expect(newest().lines.at(-1)).toEqual({ text: MODEL_AI_WORDS.drawingsLost(1), ok: false });
    expect(newest().reply).toBe(AI_SOME_MADE);
  });
});

describe('what holds a change back', () => {
  it('a Participant’s or a Viewer’s answer changes nothing, said in a line', async () => {
    for (const role of ['participate', 'view'] as const) {
      asked.fn.mockResolvedValueOnce(answer({ role, change: null, dropped: true }));
      const { result, edit, unmount } = setup(role);
      act(() => void result.current.ask('Add a hook'));
      await settled();
      expect(edit).not.toHaveBeenCalled();
      expect(newest()).toMatchObject({
        reply: AI_NONE_MADE,
        lines: [{ text: MODEL_AI_WORDS.editorOnly, ok: false }],
      });
      unmount();
    }
    // The editor's own role holds too, whatever the answer says.
    asked.fn.mockResolvedValueOnce(answer());
    const { result, edit } = setup('view');
    act(() => void result.current.ask('Add a hook'));
    await settled();
    expect(edit).not.toHaveBeenCalled();
  });

  it('a locked page, and a page moved on before the answer or while the letters were drawn', async () => {
    asked.fn.mockResolvedValue(answer());
    const locked = setup('edit', { view: { ...modelView([base()]).view, canEdit: false } });
    act(() => void locked.result.current.ask('Add a hook'));
    await settled();
    expect(newest().lines).toEqual([{ text: MODEL_AI_WORDS.locked, ok: false }]);
    locked.unmount();

    const moved = setup();
    act(() => void moved.result.current.ask('Add a hook'));
    moved.rerender({ view: { ...moved.view, focusId: 'p2' } });
    await settled();
    expect(newest().lines).toEqual([{ text: MODEL_AI_WORDS.movedOn, ok: false }]);
    moved.unmount();

    // A peer's change lands while the letters are drawn: the edit makes nothing over it.
    asked.fn.mockResolvedValue(
      answer({ change: { parts: [base(), { ...base(), id: 't', shape: 'text', text: 'A' }] } }),
    );
    const peer = setup();
    peer.draw.mockImplementation(async () => {
      peer.box.model = { parts: [base({ colour: '#000000' })] };
      return LETTERS;
    });
    act(() => void peer.result.current.ask('Add text'));
    await settled();
    expect(newest().lines).toEqual([{ text: MODEL_AI_WORDS.movedOn, ok: false }]);
    expect(peer.box.model.parts).toHaveLength(1);
    peer.unmount();

    // The tab changes while the letters are drawn.
    const away = setup();
    away.draw.mockImplementation(async () => {
      away.rerender({ view: { ...away.view, tabId: 't2' } });
      return LETTERS;
    });
    act(() => void away.result.current.ask('Add text'));
    await settled();
    expect(newest().lines).toEqual([{ text: MODEL_AI_WORDS.movedOn, ok: false }]);
  });

  it('a page still loading, or a model past the bound, is said before anything is asked', () => {
    const loading = setup('edit', { view: { ...modelView([]).view, focusId: null } });
    act(() => void loading.result.current.ask('Add a hook'));
    expect(newest().failure!.message).toBe(MODEL_AI_WORDS.loading);
    loading.unmount();
    const parts = Array.from({ length: 300 }, (_, i) =>
      base({ id: `p${i}`, name: 'n'.repeat(150) }),
    );
    const big: Model = { parts };
    const huge = setup('edit', { view: { ...modelView(big.parts).view } });
    act(() => void huge.result.current.ask('Add a hook'));
    expect(JSON.stringify(big).length).toBeGreaterThan(MODEL_AI_MODEL_MAX);
    expect(newest().failure!.message).toBe(MODEL_AI_WORDS.tooBig);
    expect(asked.fn).not.toHaveBeenCalled();
  });
});

describe('the turn’s controls', () => {
  it('asks nothing empty or while a turn runs, and Stop drops the answer unread', async () => {
    let resolve = (_: ModelAiResponse) => {};
    asked.fn.mockReturnValue(new Promise<ModelAiResponse>((r) => (resolve = r)));
    const { result, edit } = setup();
    expect(result.current.ask('   ')).toBe(false);
    act(() => void result.current.ask('Add a hook'));
    expect(result.current.ask('Again')).toBe(false);
    // New Chat waits while a turn runs.
    act(() => result.current.clear());
    expect(modelAiThread('t1')).toHaveLength(1);
    act(() => result.current.stop());
    expect(newest().status).toBe('stopped');
    resolve(answer());
    await Promise.resolve();
    expect(edit).not.toHaveBeenCalled();
    expect(newest().status).toBe('stopped');
    act(() => result.current.stop());
    act(() => result.current.clear());
    expect(modelAiThread('t1')).toHaveLength(0);
  });

  it('a stopped turn drops its change even while its letters are drawn', async () => {
    asked.fn.mockResolvedValue(
      answer({ change: { parts: [base(), { ...base(), id: 't', shape: 'text', text: 'A' }] } }),
    );
    const run = setup();
    run.draw.mockImplementation(async () => {
      run.result.current.stop();
      return LETTERS;
    });
    act(() => void run.result.current.ask('Add text'));
    await waitFor(() => expect(run.draw).toHaveBeenCalled());
    await Promise.resolve();
    expect(run.edit).not.toHaveBeenCalled();
    expect(newest().status).toBe('stopped');
  });

  it('Undo presses the editor’s Undo once, on the newest turn only', async () => {
    asked.fn.mockResolvedValue(answer());
    const { result, onUndo } = setup();
    act(() => void result.current.ask('Add a hook'));
    await settled();
    const first = newest().id;
    act(() => result.current.undo('nope'));
    expect(onUndo).not.toHaveBeenCalled();
    act(() => result.current.undo(first));
    act(() => result.current.undo(first));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(newest().undone).toBe(true);
    expect(tracked).toContain('UI·Undone·ModelAi');
    clearModelAiThread('t1');
    act(() => result.current.undo(first));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('says a refusal in the api’s words, a lost connection, and any other failure', async () => {
    const { result } = setup();
    const refusal = new AiRefusal(429, 'model_ai_built_in_limit', 'Used today’s 30.');
    asked.fn.mockRejectedValueOnce(refusal);
    act(() => void result.current.ask('One'));
    await settled();
    expect(newest().failure).toEqual({ message: 'Used today’s 30.', aiKey: null });
    asked.fn.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    act(() => void result.current.ask('Two'));
    await settled();
    expect(newest().failure!.message).toBe(MODEL_AI_WORDS.offline);
    asked.fn.mockRejectedValueOnce(new Error('500'));
    act(() => void result.current.ask('Three'));
    await settled();
    expect(newest().failure!.message).toBe(MODEL_AI_WORDS.failed);
  });

  it('drops a failure that comes back after Stop', async () => {
    let reject = (_: unknown) => {};
    asked.fn.mockReturnValue(new Promise((_, r) => (reject = r)));
    const { result } = setup();
    act(() => void result.current.ask('One'));
    act(() => result.current.stop());
    reject(new Error('late'));
    await Promise.resolve();
    expect(newest().status).toBe('stopped');
  });
});
