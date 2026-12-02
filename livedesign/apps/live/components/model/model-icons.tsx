// The 3D tools' glyphs (docs/specs/032-model/model-pages.md "The 3D tools"): each shape drawn as a small solid seen
// from above and to the side, in the stroke the palette's glyphs share.
import type { PartShape } from '@livedesign/model-engine';
import type { ReactNode } from 'react';

/** A 3D tool glyph's frame: 24 units, in the palette's stroke (the 3D palette's tiles draw in it too). */
export const Svg = ({ children, size = 20 }: { children: ReactNode; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const SHAPE_GLYPHS: Partial<Record<PartShape, () => ReactNode>> = {
  box: () => (
    <Svg>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </Svg>
  ),
  cylinder: () => (
    <Svg>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
    </Svg>
  ),
  sphere: () => (
    <Svg>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12c0 1.9 3.8 3.5 8.5 3.5s8.5-1.6 8.5-3.5" />
    </Svg>
  ),
  cone: () => (
    <Svg>
      <path d="M12 3 5 18M12 3l7 15" />
      <ellipse cx="12" cy="18" rx="7" ry="3" />
    </Svg>
  ),
  pyramid: () => (
    <Svg>
      <path d="M12 3 3 17l7 4 11-5Z" />
      <path d="M12 3l-2 18" />
    </Svg>
  ),
  wedge: () => (
    <Svg>
      <path d="M3 18 9 21l12-6-6-3Z" />
      <path d="M3 18V8l12 4M3 8l6 13" />
    </Svg>
  ),
  torus: () => (
    <Svg>
      <ellipse cx="12" cy="12" rx="9" ry="5.5" />
      <ellipse cx="12" cy="11.5" rx="3.5" ry="1.8" />
    </Svg>
  ),
  tube: () => (
    <Svg>
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <ellipse cx="12" cy="6" rx="3.2" ry="1.3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
    </Svg>
  ),
};

export const ModelGlyphs = {
  text: () => (
    <Svg>
      <path d="M5 6V4h14v2M12 4v16M9 20h6" />
    </Svg>
  ),
  star: () => (
    <Svg>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />
    </Svg>
  ),
  heart: () => (
    <Svg>
      <path d="M12 20s-8-4.7-8-10.2A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.8C20 15.3 12 20 12 20Z" />
    </Svg>
  ),
  hexagon: () => (
    <Svg>
      <path d="M12 2.5 20.2 7.2v9.6L12 21.5l-8.2-4.7V7.2Z" />
    </Svg>
  ),
  arrow: () => (
    <Svg>
      <path d="M3 9.5h10V5l8 7-8 7v-4.5H3Z" />
    </Svg>
  ),
  icon: () => (
    <Svg>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="m8 15 3-3 2 2 3-4" />
    </Svg>
  ),
  solid: () => (
    <Svg>
      <rect x="4" y="4" width="16" height="16" rx="2" fill="currentColor" fillOpacity={0.25} />
    </Svg>
  ),
  // A block with a round hole cut down into it: what a hole part does to the solid it is grouped with.
  hole: () => (
    <Svg>
      <path d="M3 8.5 12 4l9 4.5v8L12 21l-9-4.5Z" fill="currentColor" fillOpacity={0.18} />
      <path d="M3 8.5 12 13l9-4.5M12 13v8" />
      <ellipse cx="12" cy="8.5" rx="3" ry="1.5" fill="currentColor" fillOpacity={0.55} />
    </Svg>
  ),
  group: () => (
    <Svg>
      <rect x="3" y="3" width="11" height="11" rx="1.5" />
      <rect x="10" y="10" width="11" height="11" rx="1.5" fill="currentColor" fillOpacity={0.2} />
    </Svg>
  ),
  ungroup: () => (
    <Svg>
      <rect x="3" y="3" width="9" height="9" rx="1.5" />
      <rect x="12" y="12" width="9" height="9" rx="1.5" />
    </Svg>
  ),
  duplicate: () => (
    <Svg>
      <rect x="8" y="8" width="13" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </Svg>
  ),
  mirror: () => (
    <Svg>
      <path d="M12 3v18" strokeDasharray="2 2.5" />
      <path d="M9 6 3 18h6ZM15 6l6 12h-6Z" />
    </Svg>
  ),
  align: () => (
    <Svg>
      <path d="M12 3v18" />
      <rect x="6" y="6" width="12" height="4" rx="1" />
      <rect x="8" y="14" width="8" height="4" rx="1" />
    </Svg>
  ),
  drop: () => (
    <Svg>
      <path d="M12 3v10M8 9l4 4 4-4M4 20h16" />
    </Svg>
  ),
  more: () => (
    <Svg>
      <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={3} />
    </Svg>
  ),
  trash: () => (
    <Svg>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Svg>
  ),
  move: () => (
    <Svg>
      <path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" />
    </Svg>
  ),
  turn: () => (
    <Svg>
      <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" />
    </Svg>
  ),
  size: () => (
    <Svg>
      <path d="M4 20 20 4M14 4h6v6M10 20H4v-6" />
    </Svg>
  ),
  snap: () => (
    <Svg>
      <path d="M6 3v8a6 6 0 0 0 12 0V3M6 3h4v8a2 2 0 0 0 4 0V3h4" />
      <path d="M6 7h4M14 7h4" />
    </Svg>
  ),
  // Sparkles: Optimise Model.
  optimise: () => (
    <Svg>
      <path d="M12 3.5 13.6 8.4 18.5 10 13.6 11.6 12 16.5 10.4 11.6 5.5 10 10.4 8.4Z" />
      <path d="M18 15.5v4M16 17.5h4" />
    </Svg>
  ),
  // A stopwatch: the print estimate.
  estimate: () => (
    <Svg>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 9.5v4l2.5 1.5M10 3h4" />
    </Svg>
  ),
  view: () => (
    <Svg>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <circle cx="12" cy="12" r="2.5" />
    </Svg>
  ),
  // A file going up into the model: Import.
  import: () => (
    <Svg>
      <path d="M12 15V3M7 8l5-5 5 5M4 17v3h16v-3" />
    </Svg>
  ),
  export: () => (
    <Svg>
      <path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3" />
    </Svg>
  ),
  cube: (size = 40) => (
    <Svg size={size}>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </Svg>
  ),
};
