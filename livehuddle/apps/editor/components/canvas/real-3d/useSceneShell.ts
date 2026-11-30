// Real 3D's walls, roofs and rooms, kept by their content: a board change that moves no wall (a piece dragged, a
// note typed) keeps the same ones, so nothing downstream rebuilds them. Lawns grow real blades (grass-field.ts) in
// place of the stood-up rows of the old view, so grass walls are left out.

import { useMemo } from 'react';
import type { Element } from '@livehuddle/document';
import { spaceWalls } from '@/lib/space-3d/space-3d-walls';
import { spaceRoofs } from '@/lib/space-3d/space-3d-roofs';
import { spaceRooms } from '@/lib/space-3d/space-3d-cutaway';

export function useSceneShell(wallBase: readonly Element[], grassFloor: boolean) {
  const wallsKey = useMemo(
    () => JSON.stringify(spaceWalls(wallBase).filter((w) => w.kind !== 'grass')),
    [wallBase],
  );
  const walls = useMemo(() => JSON.parse(wallsKey) as ReturnType<typeof spaceWalls>, [wallsKey]);
  const roofsKey = useMemo(
    () => JSON.stringify(spaceRoofs(wallBase, { grassFloor })),
    [wallBase, grassFloor],
  );
  const roofs = useMemo(() => JSON.parse(roofsKey) as ReturnType<typeof spaceRoofs>, [roofsKey]);
  const roomsKey = useMemo(() => JSON.stringify(spaceRooms(wallBase)), [wallBase]);
  const rooms = useMemo(() => JSON.parse(roomsKey) as ReturnType<typeof spaceRooms>, [roomsKey]);
  return { walls, roofs, rooms };
}
