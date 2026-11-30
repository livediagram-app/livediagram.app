// Shared parts for the card art's panels, avatars, cursors and pills:
// the editor's surfaces drawn small, on a 300 by 96 stage (one unit is one CSS pixel in the
// card's 96px Frame). Every surface has a light and a dark half, through Tailwind's dark:
// variants and the canvas palette (--art-*), with the light value restated as the SVG attribute
// underneath. Motion comes from the fa-f-* loops (app/feature-art/modes.css).

import type { ReactNode } from 'react';
import { capBandBaselineY } from '@liveworkspace/icons';
import { FONT } from '@/components/art-tokens';
import {
  Cursor as TeammateCursor,
  Frame,
} from '@liveworkspace/marketing-site/components/feature-art/shared';

export { at } from '@/components/art-tokens';
export const BAR = 'fill-slate-200 dark:fill-slate-600';

/** The card's stage: the canvas Frame and a 300 by 96 drawing centred in it. */
export function Stage({
  children,
  canvas = true,
  overlay,
}: {
  children: ReactNode;
  canvas?: boolean;
  overlay?: ReactNode;
}) {
  return (
    <Frame canvas={canvas}>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full" fontFamily={FONT}>
        {children}
      </svg>
      {overlay}
    </Frame>
  );
}

/** A loop's start, as a style: the --d stagger of the fa-f-* loops. */
/** A person's initials in a filled circle. */
export function Avatar({
  x,
  y,
  initials,
  colour,
  r = 5.5,
}: {
  x: number;
  y: number;
  initials: string;
  colour: string;
  r?: number;
}) {
  return (
    <g>
      <circle cx={x} cy={y} r={r + 0.9} className="fill-white dark:fill-slate-800" fill="#fff" />
      <circle cx={x} cy={y} r={r} fill={colour} />
      <text
        x={x}
        // The initials centre on their cap band (optical-alignment.md "SVG text centres on its cap band too").
        y={capBandBaselineY(y, r * 0.95)}
        textAnchor="middle"
        fontSize={r * 0.95}
        fontWeight="700"
        fill="#fff"
      >
        {initials}
      </text>
    </g>
  );
}

/** A collaborator's pointer with their name tag, its tip at (0, 0) of the group. */
export function Cursor({ colour, name }: { colour: string; name?: string }) {
  return <TeammateCursor color={colour} name={name} size={10.5} />;
}
