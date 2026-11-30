// Idle Screens' logo for Real3DLayer (idle-screens.ts): one mesh on one shared texture, made with the engine and laid
// at the places the pieces' build finds (`idlePlaces`, set by the layer as it builds them).

import { useEffect, useRef, type RefObject } from 'react';
import { createIdleScreens, type IdleScreens } from './idle-screens';
import type { Real3DEngine } from './useReal3DEngine';

export function useIdleScreens(engineRef: RefObject<Real3DEngine | null>) {
  const idleRef = useRef<IdleScreens | null>(null);
  const idlePlaces = useRef<ReadonlyMap<string, readonly number[]>>(new Map());
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const made = createIdleScreens();
    e.scene.add(made.object);
    made.set(idlePlaces.current);
    idleRef.current = made;
    return () => {
      e.scene.remove(made.object);
      made.dispose();
      if (idleRef.current === made) idleRef.current = null;
    };
  }, [engineRef]);
  return { idleRef, idlePlacesRef: idlePlaces };
}
