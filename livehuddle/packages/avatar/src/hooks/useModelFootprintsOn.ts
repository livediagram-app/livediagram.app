// Whether turned pieces block where their 3D models stand (office-geometry.ts setModelFootprints), as React state: a
// world worked out from the footprints (the walk's fences, the Receptionist's route grid) keys its memo on this, so it
// is rebuilt the moment the 3D view starts or stops drawing, never left on the other view's footprints until some
// unrelated render.

import { useSyncExternalStore } from 'react';
import { modelFootprintsOn, subscribeModelFootprints } from '../office-geometry';

const offOnServer = () => false;

export function useModelFootprintsOn(): boolean {
  return useSyncExternalStore(subscribeModelFootprints, modelFootprintsOn, offOnServer);
}
