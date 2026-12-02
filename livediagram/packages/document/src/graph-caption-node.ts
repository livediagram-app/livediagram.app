// The mark a graph node named under itself carries through the layouts (graph-captions.ts), and the box it is placed
// as: the circle and its name together.

export const CAPTION_NODE = Symbol('caption-node');
/** On a name's text, while lines are routed: the circle it names. */
export const CAPTION_OF = Symbol('caption-of');

/** How a captioned node is drawn: its circle's side, and its name's box under it. */
export type CaptionSpec = { size: number; width: number; height: number; textSize: 'sm' | 'md' };

// The gap between the circle and its name.
export const CAPTION_GAP = 6;

/** The box a captioned node is placed as: the circle in the middle, its name's room under it and as much over it, so
 *  the circle sits on its row's line and the name can go above when a line leaves the circle's foot. */
export function captionedSize(spec: CaptionSpec): { width: number; height: number } {
  return {
    width: Math.max(spec.size, spec.width),
    height: spec.size + 2 * (CAPTION_GAP + spec.height),
  };
}
