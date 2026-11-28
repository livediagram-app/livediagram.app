// A Space's wildlife (docs/specs/008-canvas/wildlife.md, wildlife-mesh.ts) and its Fish Tanks' fish (fish-tank.md):
// their places found again only when one changes (wildlifeKey, fishTankKey), the creatures built the first time the
// tab has anywhere they live. Returns them, for the frame loop to pose.

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Element } from '@livehuddle/document';
import { hasWildlife, wildlifeKey, wildlifePlaces } from '@/lib/real-3d/wildlife-places';
import { fishTankKey, fishTanks } from '@/lib/real-3d/fish-tank-life';
import { Wildlife } from './wildlife-mesh';
import type { Real3DEngine } from './useReal3DEngine';

export function useSceneWildlife(
  engineRef: RefObject<Real3DEngine | null>,
  elements: readonly Element[],
  tabId: string,
  grassFloor: boolean,
): RefObject<Wildlife | null> {
  const ref = useRef<Wildlife | null>(null);
  const elementsRef = useRef(elements);
  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);
  const key = useMemo(
    () => `${wildlifeKey(elements, tabId, grassFloor)}|${fishTankKey(elements)}`,
    [elements, tabId, grassFloor],
  );
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const places = wildlifePlaces(elementsRef.current, tabId, grassFloor);
    const tanks = fishTanks(elementsRef.current);
    if (!ref.current && !hasWildlife(places) && tanks.length === 0) return;
    ref.current ??= new Wildlife(e.scene);
    ref.current.setPlaces(places);
    ref.current.setTanks(tanks);
  }, [engineRef, key, tabId, grassFloor]);
  useEffect(
    () => () => {
      ref.current?.dispose();
      ref.current = null;
    },
    [engineRef],
  );
  return ref;
}
