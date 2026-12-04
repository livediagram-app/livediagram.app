// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiRefusal } from '@liveworkspace/ask/ai-turns';
import { MODEL_AI_ERRORS, MODEL_AI_WORDS, type ModelAiResponse } from '@livedesign/api-schema';
import type { Part } from '@livedesign/model-engine';
import { modelView } from '../model-view-test-utils';
import { resetModelAiThreads } from './model-ai-thread';

// Model AI's button and panel (docs/specs/032-model/model-ai.md "The button", "The panel", "Share roles"): the button
// for everyone, sign-in for a guest, an Editor's suggestions and a turn's Changes box and Undo, the note for a
// Participant and a Viewer, a refusal; and the client's call.

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/design/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
vi.mock('next/dynamic', () => ({
  default: () =>
    function Panel(props: ModelAiPanelProps) {
      // The panel's own chunk, loaded at once in tests.
      return <LazyPanel {...props} />;
    },
}));
vi.mock('@liveworkspace/ask/composer', () => ({
  AskComposer: ({
    label,
    onAsk,
    onNewChat,
    pill,
  }: {
    label: string;
    onAsk: (q: string) => boolean;
    onNewChat: (() => void) | null;
    pill: ReactNode;
  }) => (
    <div>
      {pill}
      <button type="button" onClick={() => onAsk('Typed instruction')}>
        {label}
      </button>
      {onNewChat ? (
        <button type="button" onClick={onNewChat}>
          New Chat
        </button>
      ) : null}
    </div>
  ),
  AnswerWith: ({ onPick }: { onPick: (c: string) => void }) => (
    <>
      <button type="button" onClick={() => onPick('built-in')}>
        Pill Built-in
      </button>
      <button type="button" onClick={() => onPick('key')}>
        Pill Key
      </button>
    </>
  ),
  answeredBy: (provider: string | undefined) => (provider ? `By ${provider}` : null),
  askAiView: () => ({ using: 'built-in', key: null }),
  askAiChoiceStore: { set: vi.fn() },
  useAskAiChoice: () => 'auto',
}));
const source = vi.hoisted(() => ({ track: null as null | ((e: string) => void) }));
vi.mock('@liveworkspace/settings-ui/ai-source', () => ({
  useAiSource: (o: { track: (e: string) => void }) => {
    source.track = o.track;
    return { line: null, act: null };
  },
}));
vi.mock('@liveworkspace/workbench/components/ai/ai-source-scope', () => ({
  accountDoor: () => null,
  useEditorAiScope: () => ({ teamId: null }),
}));
vi.mock('@liveworkspace/workbench/components/chrome/auth-routes', () => ({
  useAuthHrefs: () => ({ signInHref: '/sign-in', signUpHref: '/sign-up' }),
}));
vi.mock('@liveworkspace/workbench/lib/open-settings', () => ({ requestOpenSettings: vi.fn() }));
vi.mock('@/lib/model-editor/text-outline', () => ({
  textPartOutline: async () => ({ outline: { contours: [], fill: 'nonzero' }, aspect: 1 }),
}));
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({ track: (...a: string[]) => tracked.push(a.join('·')) }));
const asked = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock('./model-ai-client', () => ({ askModelAi: asked.fn }));
const api = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api/core', () => ({
  API_BASE: '/api',
  apiFetch: api.fetch,
  apiHeaders: async () => ({}),
  expectOk: async (res: Response): Promise<unknown> => res.json(),
}));

import { ModelAiPanel as LazyPanel, type ModelAiPanelProps } from './ModelAiPanel';
import { ModelAiButton } from './ModelAiButton';

afterEach(() => {
  cleanup();
  resetModelAiThreads();
  asked.fn.mockReset();
  tracked.length = 0;
});

const base: Part = {
  id: 'base',
  shape: 'box',
  size: [60, 40, 4],
  at: [0, 0, 0],
  colour: '#3b82f6',
};
const signedIn = (level: string) =>
  (ctx.value = {
    accountUserId: 'user_a',
    can: { level },
    selfParticipant: { id: 'user_a' },
    designId: 'd1',
  });

function open(level: string | null) {
  if (level) signedIn(level);
  else ctx.value = { accountUserId: null, can: { level: 'edit' }, selfParticipant: { id: 'g' } };
  const made = modelView([base], level === 'edit');
  const onUndo = vi.fn();
  render(<ModelAiButton model={made.view} onUndo={onUndo} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ask AI' }));
  return { ...made, onUndo };
}

describe('the button', () => {
  it('opens the panel above it, pressed while it is open, and counts the opening', () => {
    open('edit');
    expect(screen.getByRole('button', { name: 'Ask AI' }).getAttribute('aria-expanded')).toBe(
      'true',
    );
    expect(screen.getByRole('dialog', { name: 'Ask AI' })).toBeTruthy();
    expect(tracked).toEqual(['UI·Opened·ModelAi']);
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tracked).toEqual(['UI·Opened·ModelAi']);
  });

  it('Escape closes it', () => {
    open('edit');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the panel', () => {
  it('asks a guest to sign in', () => {
    open(null);
    expect(screen.getByText('Sign In to Use AI')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ask or tell AI/ })).toBeNull();
  });

  it('offers an Editor three suggestions, makes a picked one’s change, and its Undo takes it back', async () => {
    const answer: ModelAiResponse = {
      reply: 'Added a hook.',
      change: { parts: [base, { ...base, id: 'hook', shape: 'torus', name: 'Hook' }] },
      dropped: false,
      provider: 'built-in',
      role: 'edit',
    };
    asked.fn.mockResolvedValue(answer);
    const { box, onUndo } = open('edit');
    expect(
      screen.getByText('Ask about the model, or tell AI to add, change or remove its parts.'),
    ).toBeTruthy();
    const suggestions = document.querySelectorAll('[data-model-ai-suggestion]');
    expect([...suggestions].map((s) => s.textContent)).toEqual([
      'Add a hook to the back',
      'Make it 20% bigger',
      'Put my initials on the front',
    ]);
    fireEvent.click(suggestions[0]!);
    await waitFor(() => expect(screen.getByText('Added a hook.')).toBeTruthy());
    expect(box.model.parts).toHaveLength(2);
    expect(screen.getByText('Added Torus “Hook”')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Undo/ }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    // New Chat clears the thread; the pill's pick is Ask's choice.
    fireEvent.click(screen.getByRole('button', { name: 'Pill Built-in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pill Key' }));
    expect(tracked).toEqual(
      expect.arrayContaining(['UI·Changed·AskAiBuiltIn', 'UI·Changed·AskAiKey']),
    );
    act(() => source.track!('opened'));
    act(() => source.track!('added'));
    expect(tracked).toEqual(
      expect.arrayContaining(['UI·Opened·AiSourceSettings', 'UI·Added·AiSourceKey']),
    );
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }));
    expect(document.querySelectorAll('[data-model-ai-suggestion]')).toHaveLength(3);
  });

  it('scrolls its thread alone, not the popover round it too (one scrollbar)', () => {
    open('edit');
    const thread = document.querySelector<HTMLElement>('[data-model-ai-panel]')!;
    expect(thread.className).toContain('overflow-y-auto');
    expect(thread.parentElement!.className).toContain('overflow-y-hidden');
    expect(thread.parentElement!.className).not.toContain('overflow-y-auto');
  });

  it('tells a Participant and a Viewer only an Editor changes the model, with one suggestion', () => {
    for (const level of ['participate', 'view']) {
      open(level);
      expect(screen.getByText('Only an Editor Can Change the Model')).toBeTruthy();
      expect(
        document.querySelector('[data-model-ai-panel]')!.getAttribute('data-model-ai-role'),
      ).toBe(level);
      expect(
        [...document.querySelectorAll('[data-model-ai-suggestion]')].map((s) => s.textContent),
      ).toEqual(['How big is this model?']);
      expect(screen.getByRole('button', { name: 'Ask about this model' })).toBeTruthy();
      cleanup();
    }
  });

  it('says a refusal in its fixed words', async () => {
    asked.fn.mockRejectedValue(new AiRefusal(503, 'model_ai_unavailable', MODEL_AI_WORDS.notSetUp));
    open('edit');
    fireEvent.click(screen.getByRole('button', { name: 'Ask or tell AI about this model' }));
    await waitFor(() =>
      expect(screen.getAllByText(MODEL_AI_WORDS.notSetUp).length).toBeGreaterThan(0),
    );
  });
});

describe('askModelAi', () => {
  it('posts to the api, throwing a refusal it names and failing anything else', async () => {
    const { askModelAi } =
      await vi.importActual<typeof import('./model-ai-client')>('./model-ai-client');
    const body = {
      designId: 'd1',
      instruction: 'Hi',
      model: { plate: 'bambu' as const, parts: [] },
    };
    const signal = new AbortController().signal;
    api.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ reply: 'Hi.', change: null }), { status: 200 }),
    );
    expect(await askModelAi('u1', body, signal)).toMatchObject({ reply: 'Hi.' });
    expect(api.fetch.mock.calls[0]![0]).toBe('/api/model-ai');
    api.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: MODEL_AI_ERRORS[0], message: 'Sign in.' }), {
        status: 403,
      }),
    );
    await expect(askModelAi('u1', body, signal)).rejects.toBeInstanceOf(AiRefusal);
    api.fetch.mockResolvedValueOnce(new Response('oops', { status: 500 }));
    await expect(askModelAi('u1', body, signal)).rejects.toThrow();
  });
});
