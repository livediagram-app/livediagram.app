// What is indoors (docs/specs/008-canvas/sky-and-weather.md "Rain": never inside): the box of every Room, Corridor and
// Office Pod, a turned one's box round it, so no drop falls and no floor wash darkens inside one. Pure.

export type Box = { x0: number; y0: number; x1: number; y1: number };

/** The kinds a roof or a ceiling keeps the weather off. */
export const INDOOR_KINDS: ReadonlySet<string> = new Set(['room', 'corridor', 'office-pod']);

type Boxed = {
  id?: string;
  type: string;
  shape?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
};

/** Every indoor piece's box, axis-aligned, in board order. */
export function indoorBoxes(elements: readonly Boxed[]): Box[] {
  const out: Box[] = [];
  for (const el of elements) {
    if (el.type !== 'shape' || !el.shape || !INDOOR_KINDS.has(el.shape)) continue;
    const x = el.x ?? 0;
    const y = el.y ?? 0;
    const w = el.width ?? 0;
    const h = el.height ?? 0;
    if (!(w > 0 && h > 0)) continue;
    const a = ((el.rotation ?? 0) * Math.PI) / 180;
    if (!a) {
      out.push({ x0: x, y0: y, x1: x + w, y1: y + h });
      continue;
    }
    // Turned about its middle: the box round its turned corners.
    const cx = x + w / 2;
    const cy = y + h / 2;
    const hw = (Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2;
    const hh = (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2;
    out.push({ x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh });
  }
  return out;
}

/** Whether a floor point lies inside any box. */
export function indoorAt(boxes: readonly Box[], x: number, y: number): boolean {
  for (const b of boxes) if (x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) return true;
  return false;
}
