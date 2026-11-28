// Lifting a piece out of the scene's one pieces geometry (docs/specs/008-canvas/3d-view.md "Dragging is smooth"): while a
// gesture changes it, its vertices are collapsed to nothing in the frozen geometry and its contact shadow hidden, and
// what the lift returns puts them back. useLiftedPieces draws the lifted pieces on their own meanwhile.

import * as THREE from 'three';
import type { ContactShadows } from './contact-shadows';

type Built = {
  ranges: ReadonlyMap<string, { from: number; to: number }>;
  spans: ReadonlyMap<
    string,
    { glass: readonly [number, number]; lines: readonly [number, number] }
  >;
};

type Mats = { solid: THREE.Material; glass: THREE.Material; line: THREE.Material };

/** Collapses floats [from, to) of a mesh's positions to nothing, and returns what puts them back. */
function collapse(mesh: THREE.Object3D | undefined, from: number, to: number): () => void {
  const attr = (mesh as THREE.Mesh | undefined)?.geometry.getAttribute('position') as
    THREE.BufferAttribute | undefined;
  if (!attr || to <= from) return () => {};
  const arr = attr.array as Float32Array;
  const saved = arr.slice(from, to);
  const write = (fill: Float32Array | null) => {
    if (fill) arr.set(fill, from);
    else arr.fill(0, from, to);
    // Added to the ranges already waiting (three clears them once uploaded): clearing them here kept only the
    // last of several pieces lifted in one tick, so a room's carried pieces stayed drawn where they started.
    attr.addUpdateRange(from, to - from);
    attr.needsUpdate = true;
  };
  write(null);
  return () => write(saved);
}

/**
 * What lifts a piece out of `group` (the pieces' geometry `built` describes): `lift(id)` hides it and returns what
 * puts it back. With every piece lifted (a whole board dragged, by you or a collaborator) the frozen geometry has
 * nothing left to show, so it is not drawn at all rather than every vertex of it drawn collapsed: that doubled a
 * whole-board drag's vertices, the most of its frame in software WebGL (measured 2026-11-28).
 */
export function pieceLifter(
  group: THREE.Group,
  built: Built,
  grounding: Pick<ContactShadows, 'hide'>,
  mats: Mats,
): (id: string) => () => void {
  const meshOf = (mat: THREE.Material) =>
    group.children.find(
      (o): o is THREE.Mesh | THREE.LineSegments =>
        (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) && o.material === mat,
    );
  const solidMesh = meshOf(mats.solid);
  const glassMesh = meshOf(mats.glass);
  const lineMesh = meshOf(mats.line);
  const lifted = new Set<string>();
  const showFrozen = () => {
    group.visible = lifted.size < built.ranges.size;
  };
  return (id) => {
    const range = built.ranges.get(id);
    const span = built.spans.get(id);
    if (!range) return () => {};
    const back = [
      grounding.hide(id),
      collapse(solidMesh, range.from * 3, range.to * 3),
      collapse(glassMesh, span?.glass[0] ?? 0, span?.glass[1] ?? 0),
      collapse(lineMesh, span?.lines[0] ?? 0, span?.lines[1] ?? 0),
    ];
    lifted.add(id);
    showFrozen();
    let done = false;
    return () => {
      if (done) return;
      done = true;
      back.forEach((f) => f());
      lifted.delete(id);
      showFrozen();
    };
  };
}
