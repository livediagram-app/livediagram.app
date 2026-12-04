// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/3d-engine.md "First load": the opening screen stays over the editor until the scene is ready,
// then crossfades out (at once under reduced motion); the suite's scene switch lets it go at once.

import * as gate from '@/lib/real-3d/scene-ready';
import { FirstLoadCurtain } from './FirstLoadCurtain';

async function load() {
  gate.sceneReady.resetForTests();
  return { ...gate, FirstLoadCurtain };
}

const curtain = () => document.querySelector('[data-first-load-curtain]');

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  document.documentElement.classList.remove('reduce-motion');
});

describe('FirstLoadCurtain', () => {
  it('stays up over the editor until the scene is ready, then fades out and goes', async () => {
    const { FirstLoadCurtain, sceneReady, SCENE_SETTLE_MS, CURTAIN_FADE_MS } = await load();
    const view = render(<FirstLoadCurtain loading />);
    expect(screen.getByText('Opening your space')).toBeTruthy();
    expect(sceneReady.state).toBe('idle');
    // The document is in: the editor mounts under it and the gate starts waiting.
    view.rerender(<FirstLoadCurtain loading={false} />);
    expect(sceneReady.state).toBe('waiting');
    expect(curtain()?.getAttribute('data-first-load-curtain')).toBe('up');
    act(() => {
      sceneReady.stage('code');
      sceneReady.stage('board');
      sceneReady.frame(true);
      vi.advanceTimersByTime(SCENE_SETTLE_MS);
    });
    expect(curtain()?.getAttribute('data-first-load-curtain')).toBe('fading');
    expect((curtain() as HTMLElement).style.pointerEvents).toBe('none');
    expect((curtain() as HTMLElement).style.opacity).toBe('0');
    act(() => {
      vi.advanceTimersByTime(CURTAIN_FADE_MS);
    });
    expect(curtain()).toBeNull();
  });

  it('goes at once under reduced motion', async () => {
    document.documentElement.classList.add('reduce-motion');
    const { FirstLoadCurtain, sceneReady, SCENE_SETTLE_MS } = await load();
    render(<FirstLoadCurtain loading={false} />);
    act(() => {
      sceneReady.stage('code');
      sceneReady.stage('board');
      sceneReady.frame(true);
      vi.advanceTimersByTime(SCENE_SETTLE_MS);
    });
    expect(curtain()).toBeNull();
  });

  it('goes after the safety timeout when the scene never reports', async () => {
    const { FirstLoadCurtain, SCENE_READY_TIMEOUT_MS, CURTAIN_FADE_MS } = await load();
    render(<FirstLoadCurtain loading={false} />);
    act(() => {
      vi.advanceTimersByTime(SCENE_READY_TIMEOUT_MS - 1);
    });
    expect(curtain()).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(curtain()?.getAttribute('data-first-load-curtain')).toBe('fading');
    act(() => {
      vi.advanceTimersByTime(CURTAIN_FADE_MS);
    });
    expect(curtain()).toBeNull();
  });

  it("lets the editor in as the document arrives under the test suite's scene switch", async () => {
    window.localStorage.setItem('livehuddle:e2e:scene-draw', 'off');
    const { FirstLoadCurtain, CURTAIN_FADE_MS } = await load();
    const view = render(<FirstLoadCurtain loading />);
    view.rerender(<FirstLoadCurtain loading={false} />);
    act(() => {
      vi.advanceTimersByTime(CURTAIN_FADE_MS);
    });
    expect(curtain()).toBeNull();
  });

  it('shows again while a later load runs, without waiting on the scene once more', async () => {
    const { FirstLoadCurtain, sceneReady, CURTAIN_FADE_MS, SCENE_READY_TIMEOUT_MS } = await load();
    const view = render(<FirstLoadCurtain loading={false} />);
    act(() => {
      vi.advanceTimersByTime(SCENE_READY_TIMEOUT_MS);
    });
    act(() => {
      vi.advanceTimersByTime(CURTAIN_FADE_MS);
    });
    expect(curtain()).toBeNull();
    view.rerender(<FirstLoadCurtain loading />);
    expect(curtain()).not.toBeNull();
    view.rerender(<FirstLoadCurtain loading={false} />);
    expect(sceneReady.state).toBe('ready');
    act(() => {
      vi.advanceTimersByTime(CURTAIN_FADE_MS);
    });
    expect(curtain()).toBeNull();
  });
});
