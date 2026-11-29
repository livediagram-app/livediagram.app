'use client';

// The Focus Lights' lit domes for Real3DLayer (focus-lights.ts): built only once the board has a Focus Light, laid from
// the lights' places each time the pieces are built, and written again whenever the lights' store says a state
// changed (lib/office/focus-lights.ts). Nothing in the frame loop: the scene's own calm frames draw the change.

import { useEffect, type RefObject } from 'react';
import type { Element } from '@livehuddle/document';
import { deskLightsNow, subscribeDeskLights } from '@/lib/office/focus-lights';
import { frameToCanvas, pieceFrame } from '@/lib/real-3d/piece-frame';
import { createFocusLights, type FocusLightPlace } from './focus-lights';
import { useSceneSignLamps } from './sign-lamps';
import type { Real3DEngine } from './useReal3DEngine';

/** Each Focus Light's dome on the canvas: the middle of its model's frame. */
export function focusLightDomes(elements: readonly Element[]): FocusLightPlace[] {
  const out: FocusLightPlace[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || el.shape !== 'focus-light') continue;
    const p = frameToCanvas(pieceFrame(el), 0, 0);
    out.push({ id: el.id, x: p.x, y: p.y });
  }
  return out;
}

export function useSceneFocusLights(
  engineRef: RefObject<Real3DEngine | null>,
  pieceBase: readonly Element[],
): void {
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const places = focusLightDomes(pieceBase);
    if (places.length === 0) return;
    const lights = createFocusLights();
    e.scene.add(lights.object);
    const write = () => lights.update(places, deskLightsNow());
    write();
    const unsubscribe = subscribeDeskLights(write);
    return () => {
      unsubscribe();
      e.scene.remove(lights.object);
      lights.dispose();
    };
  }, [engineRef, pieceBase]);
}

/** Every status light in the scene: the Focus Lights' domes and the Room Signs' lamps (sign-lamps.ts). */
export function useSceneStatusLights(
  engineRef: RefObject<Real3DEngine | null>,
  pieceBase: readonly Element[],
): void {
  useSceneFocusLights(engineRef, pieceBase);
  useSceneSignLamps(engineRef, pieceBase);
}
