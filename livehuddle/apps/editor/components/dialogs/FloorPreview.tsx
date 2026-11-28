'use client';

// One Floor picker tile's picture (docs/specs/011-theme/floors.md "The Floor picker"): the floor as the 3D view draws
// it, its tile on a plane tilted back at the 3D camera's tilt over the canvas colour (lib/floor-preview.ts). None is
// the canvas colour alone, outlined. Decorative: the tile's button carries the name.
import type { FloorPattern } from '@livehuddle/document';
import { floorPreviewStyle } from '@/lib/floor-preview';

export function FloorPreview({
  floor,
  dark,
  canvasColour,
}: {
  floor: FloorPattern | 'blank';
  dark: boolean;
  canvasColour: string;
}) {
  const plane = floorPreviewStyle(floor, dark);
  return (
    <span
      aria-hidden
      data-floor-preview={floor}
      className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg"
      style={{ backgroundColor: canvasColour }}
    >
      {plane ? (
        // Anchored at its foot, tall and wide enough that the tilted plane, narrowing as it recedes, still fills the
        // picture to its top corners.
        <span className="absolute bottom-0 left-[-100%] h-[420%] w-[300%]" style={plane} />
      ) : (
        <span className="absolute inset-2 rounded-md border border-dashed border-slate-400/70 dark:border-slate-500/70" />
      )}
    </span>
  );
}
