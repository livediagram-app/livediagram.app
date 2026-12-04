// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { modelUi } from '@/lib/model-editor/model-ui';
import { modelReplay } from '@/lib/model-editor/model-replay';
import { modelView } from '../model-view-test-utils';
import { findControl, middleOf, typeInto } from './replay-dom';
import { MODEL_TOPICS, type Replay } from './topics';
import { ModelWatchPlayer } from './ModelWatchPlayer';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const ctx = vi.hoisted(() => ({
  current: {
    hydrated: true,
    anyWelcomeOpen: false,
    isReadOnly: false,
    embedMode: false,
    userPreferences: {},
    setUserPreferences: vi.fn(),
    writeUserPreferences: vi.fn(),
    selfParticipant: null,
  } as Record<string, unknown>,
}));
vi.mock('@/app/design/[id]/EditorContext', () => ({
  useEditorContext: () => ctx.current,
  useOptionalEditorContext: () => ctx.current,
}));

beforeEach(() => {
  // jsdom lays nothing out: every element has one rect, so it counts as on screen.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
    { x: 0, y: 0, width: 10, height: 10 },
  ] as unknown as DOMRectList);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  modelUi.reset();
  modelReplay.end();
  localStorage.clear();
});

// A replay that presses nothing: each chapter's edits still run on the view.
function fakeReplay(view: ReturnType<typeof modelView>['view']): Replay & { pressed: string[] } {
  const pressed: string[] = [];
  return {
    pressed,
    view: () => view,
    press: async (name) => {
      pressed.push(name.source);
      return true;
    },
    point: async () => {},
    type: async () => {},
    middle: () => ({ x: 1, y: 1 }),
    wait: async () => {},
  };
}

// docs/specs/032-model/model-pages.md "Watch It Built".
describe('3D Watch It Built', () => {
  it('finds a control by its name, types into a field, and finds an element’s middle', () => {
    document.body.innerHTML =
      '<div id="a"><button aria-label="Add Plate">x</button><button>Export</button><input aria-label="Search icons"></div>';
    expect(findControl(/^Add Plate/)!.getAttribute('aria-label')).toBe('Add Plate');
    expect(findControl(/^Export$/, '#a')!.textContent).toBe('Export');
    expect(findControl(/^Nothing/)).toBeNull();
    expect(findControl(/x/, '#missing')).toBeNull();
    const input = document.querySelector('input')!;
    const seen = vi.fn();
    input.addEventListener('input', seen);
    typeInto(input, 'rocket');
    expect(input.value).toBe('rocket');
    expect(seen).toHaveBeenCalled();
    expect(middleOf(input)).toEqual({ x: 0, y: 0 });
  });

  it('plays every chapter of every topic against the view', async () => {
    for (const topic of MODEL_TOPICS) {
      const v = modelView([
        { id: 'b', shape: 'box', size: [20, 20, 20], at: [0, 0, 0], colour: '#3b82f6' },
        {
          id: 'h',
          shape: 'cylinder',
          size: [10, 10, 20],
          at: [0, 0, 20],
          colour: '#3b82f6',
          hole: true,
        },
      ]);
      modelUi.select('p1', ['b', 'h']);
      const r = fakeReplay(v.view);
      for (const c of topic.chapters) await c.run(r);
      expect(r.pressed.length, topic.id).toBeGreaterThan(0);
    }
  });

  it('plays a topic on a copy, ends with Your Turn, and puts the model back', async () => {
    vi.useFakeTimers();
    const v = modelView([
      { id: 'a', shape: 'box', size: [10, 10, 10], at: [0, 0, 0], colour: '#000' },
    ]);
    const onEnded = vi.fn();
    const topic = {
      id: 't',
      title: 'Test',
      line: 'A test',
      seconds: 1,
      chapters: [
        { id: 'one', name: 'One', say: 'does one.', run: async (r: Replay) => r.wait(100) },
        {
          id: 'two',
          name: 'Two',
          say: 'does two.',
          run: async (r: Replay) => void (await r.press(/^Nope/)),
        },
      ],
    };
    render(<ModelWatchPlayer topic={topic} view={v.view} hasMore onEnded={onEnded} />);
    expect(modelReplay.get()?.model.parts).toEqual([]);
    expect(screen.getByRole('status').textContent).toContain('does one.');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByRole('status').textContent).toContain('is done');
    fireEvent.click(screen.getByRole('button', { name: 'Replay One' }));
    fireEvent.click(screen.getByRole('button', { name: 'Your Turn' }));
    expect(onEnded).toHaveBeenCalledWith('finished');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onEnded).toHaveBeenCalledWith('skipped');
    cleanup();
    expect(modelReplay.get()).toBeNull();
    vi.useRealTimers();
  });

  it('offers Get Started with the topics, and plays the one picked', async () => {
    const { ModelWatchHost } = await import('./ModelWatchHost');
    const { tourOffer } = await import('@liveworkspace/workbench/components/tour/tour-offer');
    const v = modelView([]);
    render(<ModelWatchHost view={v.view} />);
    const offer = tourOffer();
    expect(offer?.label).toBe('Watch It Built');
    act(() => offer!.start());
    expect(screen.getByText('The Basics')).toBeTruthy();
    fireEvent.click(screen.getByText('Make a Keyring'));
    expect(JSON.parse(localStorage.getItem('livedesign:model-watch-taken')!)).toEqual([
      'model-keyring',
    ]);
  });
});
