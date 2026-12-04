// Real 3D's walls and roofs (docs/specs/008-canvas/3d-engine.md, 3d-view.md "Walls in front of you are cut away"):
// each wall standing and cut down, the doors in its doorways and each roof, built only when they change; and the aim
// of a wall piece at the wall the pointer is over (wall-aim.ts).

import { useEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { roofMesh } from '@/lib/real-3d/scene-roofs';
import {
  wallMesh,
  wallPalette,
  WALL_CUT_HEIGHT,
  type WallPalette,
} from '@/lib/real-3d/scene-walls';
import { WALL_RISE } from '@/lib/real-3d/models/kit';
import { setReal3DWallAim } from '@/lib/real-3d/real-3d-pick';
import { faceOnWalls, hangsOnWall } from '@/lib/real-3d/wall-held-pieces';
import { wallHitAlong } from '@/lib/real-3d/wall-aim';
import type { spaceWalls } from '@/lib/space-3d/space-3d-walls';
import type { spaceRoofs } from '@/lib/space-3d/space-3d-roofs';
import { createDoorMotion, NO_DOOR_MOTION } from './door-motion';
import {
  buildGroup,
  disposeFades,
  fadeGroup,
  type SceneState,
  type StaticScene,
} from './real3d-scene-kit';
import type { Real3DEngine } from './useReal3DEngine';

export function useSceneWalls(
  engineRef: RefObject<Real3DEngine | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  staticRef: RefObject<SceneState>,
  walls: ReturnType<typeof spaceWalls>,
  roofs: ReturnType<typeof spaceRoofs>,
  paletteKey: string,
): void {
  // Each wall's cut-away as the last build left it, by id: a rebuild (every tick of a room's resize) keeps a wall that was
  // cut down cut down, rather than standing it back up for the frame loop to fade down again (QA 2026-11-29: the front
  // wall of a room being resized stood up over it for the whole drag).
  const lastCut = useRef(new Map<string, { cut: number; want: number; seen: number }>());
  // The walls and roofs: rebuilt only when they change, not on every board change (each wall clones its materials).
  useEffect(() => {
    const e = engineRef.current;
    const canvas = canvasRef.current;
    if (!e || !canvas) return;
    const tokens =
      canvas.parentElement?.querySelector('[data-space-walls]') ?? canvas.parentElement;
    const style = tokens ? getComputedStyle(tokens) : null;
    const palette: WallPalette = wallPalette((n) => style?.getPropertyValue(n) ?? '');
    const disposers: (() => void)[] = [];
    const root = new THREE.Group();
    const wallMap: StaticScene['walls'] = new Map();
    for (const w of walls) {
      // Each wall standing, and cut down (shown in its place while you stand in front of it).
      const built = buildGroup(wallMesh(w, palette).rise(WALL_RISE), e.mats);
      const low = buildGroup(wallMesh(w, palette, WALL_CUT_HEIGHT).rise(WALL_RISE), e.mats);
      const was = lastCut.current.get(w.id);
      const cut = was?.cut ?? 0;
      built.group.visible = cut < 1;
      low.group.visible = cut > 0;
      if (cut > 0) {
        const t = cut * cut * (3 - 2 * cut);
        fadeGroup(built.group, 1 - t);
        fadeGroup(low.group, t);
      }
      root.add(built.group, low.group);
      wallMap.set(w.id, {
        group: built.group,
        low: low.group,
        height: w.height,
        cut,
        want: was?.want ?? 0,
        seen: was?.seen ?? 0,
      });
      disposers.push(built.dispose, low.dispose, () => {
        disposeFades(built.group);
        disposeFades(low.group);
      });
    }
    const doorMotion = createDoorMotion(
      walls,
      palette,
      (b) => buildGroup(b, e.mats),
      (id) => {
        const w = wallMap.get(id);
        return w && [w.group, w.low];
      },
    );
    disposers.push(doorMotion.dispose);
    const roofMap: StaticScene['roofs'] = new Map();
    for (const r of roofs) {
      const built = buildGroup(roofMesh(r, palette).rise(WALL_RISE), e.mats);
      // Its own materials (a roof is a handful of meshes), so it fades on its own as it lifts off.
      const mats: THREE.Material[] = [];
      built.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.LineSegments)) return;
        const m = (o.material as THREE.Material).clone();
        o.material = m;
        mats.push(m);
      });
      root.add(built.group);
      roofMap.set(r.id, { group: built.group, lift: 0, mats });
      disposers.push(built.dispose, () => mats.forEach((m) => m.dispose()));
    }
    e.scene.add(root);
    const st = staticRef.current;
    st.walls = wallMap;
    st.roofs = roofMap;
    st.doors = doorMotion;
    const cuts = lastCut.current;
    return () => {
      cuts.clear();
      for (const [id, w] of wallMap)
        if (w.cut > 0) cuts.set(id, { cut: w.cut, want: w.want, seen: w.seen });
      e.scene.remove(root);
      disposers.forEach((d) => d());
      st.walls = new Map();
      st.roofs = new Map();
      st.doors = NO_DOOR_MOTION;
    };
  }, [engineRef, canvasRef, staticRef, walls, roofs, paletteKey]);
  // A wall piece aims at the wall the pointer is over, not the floor behind it (wall-aim.ts): the sight line through a
  // floor point, from the camera this frame drew with, against the walls as they stand now (a cut one is low).
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const ndc = new THREE.Vector3();
    const near = new THREE.Vector3();
    const far = new THREE.Vector3();
    const low = {
      has: (id: string) => (staticRef.current?.walls.get(id)?.cut ?? 0) >= 0.5,
    };
    // A piece that hangs on its wall goes down with a cut wall, out of sight (wall-held-pieces.ts), so it never goes on
    // one: not where the sight line meets it low, nor as the nearest face turned toward the camera (QA 2026-11-28: a
    // Room Sign dragged toward the front of a room jumped onto the cut-down front wall and vanished, over the door).
    const cutWalls = () => walls.filter((w) => low.has(w.id));
    setReal3DWallAim(({ x, y }, shape) => {
      const hangs = shape !== undefined && hangsOnWall(shape);
      ndc.set(x, y, 0).applyMatrix4(e.camera.projectionMatrix);
      if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y)) return null;
      near.set(ndc.x, ndc.y, -1).applyMatrix4(e.camera.projectionMatrixInverse);
      far.set(ndc.x, ndc.y, 1).applyMatrix4(e.camera.projectionMatrixInverse);
      // From the camera's side (the end higher above the floor), into the scene.
      const [from, to] = far.z > near.z ? [far, near] : [near, far];
      const dir = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
      // Over no wall (the floor before one), it still goes only on a face the camera sees (wall-pieces.md "Held on its
      // wall"), never the far face of the wall nearest its floor point: toward the camera.
      const faceOk = hangs
        ? (face: { line: number; vertical: boolean; lo: number; hi: number }) =>
            !faceOnWalls(face, cutWalls())
        : undefined;
      const hit = wallHitAlong(walls, low, { x: from.x, y: from.y, z: from.z }, dir, hangs);
      return { ...(hit ?? { at: { x, y }, toward: { x: from.x, y: from.y } }), faceOk };
    });
    return () => setReal3DWallAim(null);
  }, [engineRef, staticRef, walls]);
}
