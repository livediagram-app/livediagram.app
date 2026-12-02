// The 3D tools' glyphs (docs/specs/032-model/model-pages.md "The 3D tools"): each shape drawn as a small solid seen
// from above and to the side, in the stroke the palette's glyphs share.
import type { PartShape } from '@livedesign/model-engine';
import type { ReactNode } from 'react';
import { lucideGlyph } from '@liveworkspace/ui';
import {
  lucideAlignCenterVertical,
  lucideArrowDownToLine,
  lucideCopy,
  lucideDownload,
  lucideEllipsis,
  lucideFileUp,
  lucideFlipHorizontal2,
  lucideGroup,
  lucideLock,
  lucideLockOpen,
  lucideMagnet,
  lucideMove,
  lucideRotateCw,
  lucideScaling,
  lucideSparkles,
  lucideTimer,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';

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

// The commands' glyphs are the shared lucide set every app's toolbars draw with; the shapes above are the 3D tools' own.
const AlignCenterVerticalGlyph = lucideGlyph(lucideAlignCenterVertical, 20);
const ArrowDownToLineGlyph = lucideGlyph(lucideArrowDownToLine, 20);
const CopyGlyph = lucideGlyph(lucideCopy, 20);
const DownloadGlyph = lucideGlyph(lucideDownload, 20);
const EllipsisGlyph = lucideGlyph(lucideEllipsis, 20);
const FileUpGlyph = lucideGlyph(lucideFileUp, 20);
const FlipHorizontal2Glyph = lucideGlyph(lucideFlipHorizontal2, 20);
const GroupGlyph = lucideGlyph(lucideGroup, 20);
const LockGlyph = lucideGlyph(lucideLock, 20);
const LockOpenGlyph = lucideGlyph(lucideLockOpen, 20);
const MagnetGlyph = lucideGlyph(lucideMagnet, 20);
const MoveGlyph = lucideGlyph(lucideMove, 20);
const RotateCwGlyph = lucideGlyph(lucideRotateCw, 20);
const ScalingGlyph = lucideGlyph(lucideScaling, 20);
const SparklesGlyph = lucideGlyph(lucideSparkles, 20);
const TimerGlyph = lucideGlyph(lucideTimer, 20);
const Trash2Glyph = lucideGlyph(lucideTrash2, 20);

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
  group: () => <GroupGlyph />,
  ungroup: () => (
    <Svg>
      <rect x="3" y="3" width="9" height="9" rx="1.5" />
      <rect x="12" y="12" width="9" height="9" rx="1.5" />
    </Svg>
  ),
  duplicate: () => <CopyGlyph />,
  mirror: () => <FlipHorizontal2Glyph />,
  align: () => <AlignCenterVerticalGlyph />,
  drop: () => <ArrowDownToLineGlyph />,
  plates: () => (
    <Svg>
      <path d="M2.5 15 6 9h6l-3.5 6ZM12 15l3.5-6h6L18 15ZM5.5 9V7.5M17.5 9V6.5" />
    </Svg>
  ),
  more: () => <EllipsisGlyph />,
  lock: () => <LockGlyph />,
  unlock: () => <LockOpenGlyph />,
  trash: () => <Trash2Glyph />,
  move: () => <MoveGlyph />,
  turn: () => <RotateCwGlyph />,
  size: () => <ScalingGlyph />,
  snap: () => <MagnetGlyph />,
  // Sparkles: Optimise Model.
  optimise: () => <SparklesGlyph />,
  // A stopwatch: the print estimate.
  estimate: () => <TimerGlyph />,
  view: () => (
    <Svg>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <circle cx="12" cy="12" r="2.5" />
    </Svg>
  ),
  // A file going up into the model: Import.
  import: () => <FileUpGlyph />,
  export: () => <DownloadGlyph />,
  cube: (size = 40) => (
    <Svg size={size}>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </Svg>
  ),
};
