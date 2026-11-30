'use client';

// The TV on the flat canvas (docs/specs/009-elements/screen-and-room-sign.md "TV"): the Screen that stands free on a
// low media cabinet. Facing Down it shows the Screen's own face (a share, its source or the idle face, pressable as a
// Screen is) on its panel over the cabinet; facing Up its plain back; facing Left or Right its side, a slim panel on
// its cabinet. Its parts are TV_ART's fractions of its box, the same the 3D model is built from.
import { pieceFacing, TV_ART, type ShapeElement } from '@livehuddle/document';
import { ScreenView } from './ScreenView';

const A = TV_ART;
const pct = (v: number) => `${v * 100}%`;
type Part = { x: number; y: number; w: number; h: number };
const place = (p: Part) => ({ left: pct(p.x), top: pct(p.y), width: pct(p.w), height: pct(p.h) });

function Cabinet({ part }: { part: Part }) {
  return (
    <span
      aria-hidden
      className="absolute"
      style={{
        ...place(part),
        borderRadius: 3,
        background: `linear-gradient(180deg, ${A.tones.cabinetTop} 0 18%, ${A.tones.cabinet} 18%)`,
        boxShadow: `inset 0 0 0 1px ${A.tones.cabinetEdge}, 2px 3px 0 rgba(0,0,0,0.16)`,
      }}
    />
  );
}

function Neck({ part }: { part: Part }) {
  return (
    <span aria-hidden className="absolute" style={{ ...place(part), background: A.tones.back }} />
  );
}

export function TvView({ element, animClass }: { element: ShapeElement; animClass?: string }) {
  const facing = pieceFacing(element);
  if (facing === 'n')
    return (
      <div className={`pointer-events-none absolute inset-0 ${animClass ?? ''}`}>
        <Cabinet part={A.cabinet} />
        <Neck part={A.neck} />
        <div className="absolute" style={place(A.panel)}>
          <ScreenView element={element} />
        </div>
      </div>
    );
  // Its back, or its side: drawn plain, with nothing on show (its glass faces away).
  const side = facing === 'e' || facing === 'w';
  const panel: Part = side ? { x: 0.46, y: 0.08, w: 0.08, h: 0.62 } : A.panel;
  const cabinet: Part = side ? { x: 0.2, y: 0.75, w: 0.6, h: 0.25 } : A.cabinet;
  return (
    <div
      role="img"
      aria-label="TV"
      className={`pointer-events-none absolute inset-0 ${animClass ?? ''}`}
    >
      <Cabinet part={cabinet} />
      <Neck part={{ x: 0.47, y: side ? 0.7 : A.neck.y, w: 0.06, h: side ? 0.05 : A.neck.h }} />
      <span
        aria-hidden
        className="absolute"
        style={{
          ...place(panel),
          borderRadius: side ? 2 : 6,
          background: A.tones.back,
          boxShadow: `inset 0 0 0 1px #4b5563, 2px 3px 0 rgba(0,0,0,0.16)`,
        }}
      />
    </div>
  );
}
