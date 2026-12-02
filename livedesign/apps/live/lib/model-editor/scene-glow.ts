// A selected part's glow (docs/specs/032-model/model-pages.md "Selecting parts"): a brand-tinted skin over the part,
// flaring bright the moment it is selected and settling to a soft tint while it stays selected, so which part was
// picked is never in doubt. With reduced motion it is the soft tint at once.
import {
  AdditiveBlending,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  type BufferGeometry,
  type Material,
} from 'three';

// The tint a selected part keeps, and the flare it starts from.
export const GLOW_REST = 0.16;
export const GLOW_FLARE = 0.7;
// How long the flare takes to settle, ms.
export const GLOW_MS = 1100;

/** The glow's opacity `t` ms after selection: the flare easing out to the rest tint. */
export function glowAt(t: number): number {
  if (t >= GLOW_MS) return GLOW_REST;
  const k = 1 - Math.max(0, t) / GLOW_MS;
  return GLOW_REST + (GLOW_FLARE - GLOW_REST) * k * k;
}

/** The glow skin for a unit's geometry, drawn over it (never picked, never casting a shadow). */
export function glowMesh(geometry: BufferGeometry, colour: number | string, opacity: number): Mesh {
  const m = new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  m.raycast = () => {};
  m.renderOrder = 2;
  m.userData.glow = true;
  return m;
}

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** What a selected unit wears: its glow and its outline, on its mesh. */
export type MarkedView = {
  mesh: Mesh;
  glow: Mesh | null;
  glowFrom: number;
  outline: LineSegments | null;
  ids: string[];
};

/** The selection's marks over the scene's units: each selected unit's glow and outline, each part flaring once
 *  when it joins the selection (a part selected again within its flare, or rebuilt mid-flare, carries on the same
 *  shimmer, never a second), then easing to its rest tint a frame at a time. */
export class SelectionMarks {
  // When each part's flare began, kept through rebuilds; gone once settled.
  private readonly flaredAt = new Map<string, number>();
  private frame = 0;
  private stopped = false;
  private readonly colour: number | string;
  private readonly outlineMaterial: LineBasicMaterial;
  private readonly views: () => Iterable<MarkedView>;
  private readonly render: () => void;

  constructor(colour: number | string, views: () => Iterable<MarkedView>, render: () => void) {
    this.colour = colour;
    this.outlineMaterial = new LineBasicMaterial({ color: colour });
    this.views = views;
    this.render = render;
  }

  /** Marks the units `selection` takes (and clears the rest), `before` being the selection it replaces. */
  mark(before: ReadonlySet<string>, selection: ReadonlySet<string>): void {
    const now = performance.now();
    const still = reducedMotion();
    for (const id of selection)
      if (!before.has(id) && !(now - (this.flaredAt.get(id) ?? -Infinity) < GLOW_MS))
        this.flaredAt.set(id, still ? -Infinity : now);
    for (const [id, at] of this.flaredAt) if (now - at >= GLOW_MS) this.flaredAt.delete(id);
    for (const view of this.views()) {
      const on = view.ids.some((id) => selection.has(id));
      if (on) {
        const from = Math.max(...view.ids.map((id) => this.flaredAt.get(id) ?? -Infinity));
        view.glowFrom = Number.isFinite(from) ? from : -GLOW_MS;
        if (!view.glow) {
          view.glow = glowMesh(view.mesh.geometry, this.colour, glowAt(now - view.glowFrom));
          view.mesh.add(view.glow);
        }
      } else this.dropGlow(view);
      if (on && !view.outline) {
        view.outline = new LineSegments(
          new EdgesGeometry(view.mesh.geometry, 30),
          this.outlineMaterial,
        );
        view.mesh.add(view.outline);
      } else if (!on) this.dropOutline(view);
    }
    this.settle();
  }

  /** A unit leaving the scene: its marks go with it. */
  drop(view: MarkedView): void {
    this.dropOutline(view);
    this.dropGlow(view);
  }

  private dropOutline(view: MarkedView): void {
    if (!view.outline) return;
    view.mesh.remove(view.outline);
    view.outline.geometry.dispose();
    view.outline = null;
  }

  private dropGlow(view: MarkedView): void {
    if (!view.glow) return;
    view.mesh.remove(view.glow);
    (view.glow.material as Material).dispose();
    view.glow = null;
  }

  private settle(): void {
    if (this.frame || this.stopped) return;
    const step = () => {
      this.frame = 0;
      if (this.stopped) return;
      const now = performance.now();
      let flaring = false;
      for (const view of this.views()) {
        if (!view.glow) continue;
        const t = now - view.glowFrom;
        (view.glow.material as MeshBasicMaterial).opacity = glowAt(t);
        if (t < GLOW_MS) flaring = true;
      }
      this.render();
      if (flaring) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  dispose(): void {
    this.stopped = true;
    cancelAnimationFrame(this.frame);
    this.outlineMaterial.dispose();
  }
}
