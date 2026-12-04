'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { curtainFadeMs, sceneReady } from '@/lib/real-3d/scene-ready';
import { sceneDrawOff } from '@/lib/real-3d/scene-draw-switch';
import { DocumentLoading } from './DocumentLoading';

// The opening screen over the editor on a first load (docs/specs/008-canvas/3d-engine.md "First load"): up while the
// document loads, and kept up once the editor mounts under it until the Space's first whole frame is ready
// (lib/real-3d/scene-ready.ts), then crossfaded out once (at once under reduced motion). The editor page keeps this
// one element mounted across the document arriving, so the screen never remounts as the editor comes in under it.

type Phase = 'up' | 'fading' | 'gone';

export function FirstLoadCurtain({ loading }: { loading: boolean }) {
  const state = useSyncExternalStore(
    sceneReady.subscribe,
    () => sceneReady.state,
    () => 'idle' as const,
  );
  // The editor is up under the screen: the gate starts waiting (its safety timeout with it). The test suite's scene
  // switch lets it in at once, as before.
  useEffect(() => {
    if (!loading) sceneReady.arm(sceneDrawOff());
  }, [loading]);
  const up = loading || state !== 'ready';
  const [phase, setPhase] = useState<Phase>(up ? 'up' : 'gone');
  if (up && phase !== 'up') setPhase('up');
  // Under reduced motion it goes at once, with no fade.
  if (!up && phase === 'up') setPhase(curtainFadeMs(prefersReducedMotion()) ? 'fading' : 'gone');
  useEffect(() => {
    if (phase !== 'fading') return;
    const t = window.setTimeout(() => setPhase('gone'), curtainFadeMs(false));
    return () => window.clearTimeout(t);
  }, [phase]);
  if (phase === 'gone') return null;
  const fading = phase === 'fading';
  return (
    <div
      data-first-load-curtain={fading ? 'fading' : 'up'}
      aria-hidden={fading || undefined}
      className="fixed inset-0 z-[1000]"
      style={{
        opacity: fading ? 0 : 1,
        // CURTAIN_FADE_MS, within the chrome's 250 ms motion budget.
        transition: 'opacity 240ms ease-out',
        pointerEvents: fading ? 'none' : undefined,
      }}
    >
      <DocumentLoading stage="opening" />
    </div>
  );
}
