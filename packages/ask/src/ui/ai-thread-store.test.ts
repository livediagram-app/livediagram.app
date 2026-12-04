import { describe, expect, it, vi } from 'vitest';
import { AI_THREAD_MAX, createAiThreads } from './ai-thread-store';
import { AI_NONE_MADE, AI_SOME_MADE, replyShown } from './ai-turn-lines';

describe('createAiThreads', () => {
  it('starts, updates and clears a thread a key, telling its listeners', () => {
    const store = createAiThreads();
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    expect(store.thread('a')).toEqual([]);
    const id = store.start('a', 'Make it bigger');
    expect(store.thread('a')).toEqual([
      { id, instruction: 'Make it bigger', status: 'asking', reply: '', lines: [], steps: 0 },
    ]);
    store.update('a', id, { status: 'done', reply: 'Done.', steps: 1 });
    expect(store.thread('a')[0]).toMatchObject({ status: 'done', reply: 'Done.', steps: 1 });
    expect(store.thread('b')).toEqual([]);
    expect(heard).toHaveBeenCalledTimes(2);
    store.clear('a');
    expect(store.thread('a')).toEqual([]);
    expect(heard).toHaveBeenCalledTimes(3);
    stop();
    store.start('a', 'Again');
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('leaves a cleared turn and an empty key alone', () => {
    const store = createAiThreads();
    const heard = vi.fn();
    store.subscribe(heard);
    const id = store.start('a', 'q');
    store.clear('a');
    heard.mockClear();
    store.update('a', id, { status: 'done' });
    store.clear('a');
    expect(heard).not.toHaveBeenCalled();
    expect(store.thread('a')).toEqual([]);
  });

  it('changes only the turn named', () => {
    const store = createAiThreads();
    const first = store.start('a', 'one');
    store.start('a', 'two');
    store.update('a', first, { status: 'stopped' });
    expect(store.thread('a').map((t) => t.status)).toEqual(['stopped', 'asking']);
  });

  it('keeps the newest turns and numbers them afresh after a reset', () => {
    const store = createAiThreads();
    for (let i = 0; i < AI_THREAD_MAX + 2; i++) store.start('a', `q${i}`);
    expect(store.thread('a')).toHaveLength(AI_THREAD_MAX);
    expect(store.thread('a')[0]!.instruction).toBe('q2');
    store.reset();
    expect(store.thread('a')).toEqual([]);
    expect(store.start('a', 'q')).toBe('t1');
  });

  it('keeps each store its own', () => {
    const one = createAiThreads();
    const two = createAiThreads();
    one.start('a', 'q');
    expect(two.thread('a')).toEqual([]);
  });
});

describe('replyShown', () => {
  const made = { text: 'Added a box', ok: true };
  const failed = { text: 'No such part', ok: false };
  it('keeps the words unless a change was not made', () => {
    expect(replyShown('Done.', [])).toBe('Done.');
    expect(replyShown('Done.', [made])).toBe('Done.');
    expect(replyShown('Done.', [failed])).toBe(AI_NONE_MADE);
    expect(replyShown('Done.', [made, failed])).toBe(AI_SOME_MADE);
  });
});
