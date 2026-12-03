import type { ReactElement } from 'react';
import type { TemplateKind } from '@livedocuments/templates';
import { pv } from '@liveworkspace/template-previews/motion';

// Group 29: the print templates (docs/specs/008-canvas/canvas-and-palette.md "Print templates"): Certificate,
// Invitation and Restaurant Menu. Each draws its one sheet in its proportions (A4 landscape or portrait) in the
// template's own colours. Static SVG preview tiles (one branch per TemplateKind; see template-preview.tsx for who
// renders them); TemplatePreview chains the groups with ??.

const NAVY = 'rgb(27 42 74)';
const GOLD = 'rgb(201 165 78)';
const CREAM = 'rgb(253 250 242)';
const FOREST = 'rgb(31 59 51)';
const BLUSH = 'rgb(241 195 177)';
const SAGE = 'rgb(159 184 165)';
const INK = 'rgb(38 35 31)';
const MUTED = 'rgb(168 159 144)';
const ACCENT = 'rgb(62 92 75)';

export function templatePreviewGroup29(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    case 'certificate':
      // An A4 landscape certificate: a navy frame, a gold line with corner diamonds, the heading, the name over a gold
      // rule, the reason, two signatures and the seal on its ribbons. Hover story: the seal shines.
      return (
        <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
          <rect x="12" y="6" width="56" height="39.5" rx="0.8" fill={NAVY} />
          <rect x="14" y="8" width="52" height="35.5" fill={CREAM} />
          <rect
            x="15.2"
            y="9.2"
            width="49.6"
            height="33.1"
            fill="none"
            stroke={GOLD}
            strokeWidth="0.4"
          />
          {[
            [15.2, 9.2],
            [64.8, 9.2],
            [15.2, 42.3],
            [64.8, 42.3],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x! - 0.7}
              y={y! - 0.7}
              width="1.4"
              height="1.4"
              fill={GOLD}
              transform={`rotate(45 ${x} ${y})`}
            />
          ))}
          <rect x="33" y="11.6" width="14" height="0.8" rx="0.3" fill={GOLD} />
          <rect x="29" y="13.6" width="22" height="3.6" rx="0.8" fill={NAVY} />
          <rect x="35" y="18.6" width="10" height="0.8" rx="0.3" fill={GOLD} />
          <rect x="27" y="21.4" width="26" height="3.8" rx="0.9" fill={NAVY} />
          <rect x="30" y="26.4" width="20" height="0.4" fill={GOLD} />
          <rect x="27" y="28.2" width="26" height="0.9" rx="0.4" fill={MUTED} />
          <rect x="30" y="30" width="20" height="0.9" rx="0.4" fill={MUTED} />
          {[19, 49].map((x) => (
            <g key={x}>
              <path
                d={`M${x + 1.5} 36 Q${x + 3.5} 34.4 ${x + 5.5} 36 T${x + 9.5} 36`}
                fill="none"
                stroke={NAVY}
                strokeWidth="0.5"
              />
              <rect x={x} y="37.4" width="12" height="0.4" fill={NAVY} />
              <rect x={x + 3} y="38.6" width="6" height="0.7" rx="0.3" fill={MUTED} />
            </g>
          ))}
          <path d="M38.2 37 L36.6 42 L37.8 41.4 L38.6 42.4 L39.6 37.6 Z" fill={NAVY} />
          <path d="M41.8 37 L43.4 42 L42.2 41.4 L41.4 42.4 L40.4 37.6 Z" fill={NAVY} />
          <circle cx="40" cy="35.6" r="3.4" fill={GOLD} />
          <circle cx="40" cy="35.6" r="2.5" fill={NAVY} />
          <circle
            className="pv-pulse"
            cx="40"
            cy="35.6"
            r="1.1"
            fill={GOLD}
            style={pv({ '--pv-at': '700ms' })}
          />
        </svg>
      );
    case 'invitation':
      // An A4 portrait card: a green arch edged in gold, confetti and balloons round its top, the name, "30th" in
      // gold, the date between rules and the RSVP. Hover story: the balloons bob in turn.
      return (
        <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
          <rect x="25" y="3" width="30" height="44" rx="1.2" fill="rgb(248 242 231)" />
          <path d="M28.6 47 V20 a11.4 11.4 0 0 1 22.8 0 V47 Z" fill={GOLD} />
          <path d="M29 47 V20 a11 11 0 0 1 22 0 V47 Z" fill={FOREST} />
          <path d="M30 47 V20 a10 10 0 0 1 20 0 V47" fill="none" stroke={GOLD} strokeWidth="0.3" />
          {[
            [27, 5, GOLD],
            [33, 6.5, BLUSH],
            [40, 5, SAGE],
            [46, 6.8, GOLD],
            [53, 5.2, BLUSH],
            [26.4, 22, SAGE],
            [53.6, 24, GOLD],
          ].map(([x, y, c]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.45" fill={c as string} />
          ))}
          {[
            [27.6, 10.5, BLUSH],
            [30.2, 8.6, GOLD],
            [52.6, 11, GOLD],
          ].map(([x, y, c], i) => (
            <g key={`${x}`} className="pv-pulse" style={pv({ '--pv-at': `${600 + i * 250}ms` })}>
              <path
                d={`M${x} ${(y as number) + 1.6} v4`}
                stroke="rgb(176 141 60)"
                strokeWidth="0.2"
              />
              <ellipse cx={x} cy={y} rx="1.3" ry="1.6" fill={c as string} />
            </g>
          ))}
          <rect x="36" y="15" width="8" height="0.6" rx="0.3" fill={GOLD} />
          <rect x="35" y="17" width="10" height="2" rx="0.6" fill={BLUSH} />
          <rect x="34" y="20.4" width="12" height="5" rx="1" fill={GOLD} />
          <rect x="34.5" y="26.6" width="11" height="0.8" rx="0.3" fill="rgb(251 244 230)" />
          <rect x="34" y="28.6" width="12" height="0.6" rx="0.3" fill={SAGE} />
          <rect x="32" y="31" width="5" height="0.3" fill={GOLD} />
          <rect x="32" y="33" width="5" height="0.3" fill={GOLD} />
          <rect x="43" y="31" width="5" height="0.3" fill={GOLD} />
          <rect x="43" y="33" width="5" height="0.3" fill={GOLD} />
          <rect x="38.6" y="30.6" width="2.8" height="2.6" rx="0.4" fill={GOLD} />
          <rect x="33.5" y="35.4" width="13" height="0.9" rx="0.4" fill="rgb(251 244 230)" />
          <rect x="35.5" y="37" width="9" height="0.6" rx="0.3" fill={SAGE} />
          <rect x="35" y="39.2" width="10" height="0.6" rx="0.3" fill={GOLD} />
          <rect x="34.5" y="41.6" width="11" height="0.8" rx="0.4" fill="rgb(251 244 230)" />
        </svg>
      );
    case 'restaurant-menu':
      // An A4 portrait menu: the name and tagline over a rule, two columns of sections, each dish a name, its marks and
      // a price in its own column over its description, and the foot. Hover story: the dishes light up down the columns.
      return (
        <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
          <rect x="25" y="3" width="30" height="44" rx="1.2" fill="rgb(250 246 238)" />
          <rect x="35.5" y="5.2" width="9" height="0.5" rx="0.2" fill={ACCENT} />
          <rect x="33" y="6.6" width="14" height="2.6" rx="0.4" fill={INK} />
          <rect x="35" y="10" width="10" height="0.7" rx="0.3" fill={MUTED} />
          <rect x="34" y="11.8" width="5" height="0.25" fill={MUTED} />
          <circle cx="40" cy="11.9" r="0.5" fill={ACCENT} />
          <rect x="41" y="11.8" width="5" height="0.25" fill={MUTED} />
          {[27.5, 41].map((x, c) =>
            [0, 1].map((s) => {
              const top = 14.8 + s * 14;
              return (
                <g key={`${c}-${s}`}>
                  <rect x={x} y={top} width="4" height="0.6" rx="0.2" fill={ACCENT} />
                  <rect
                    x={x + 4.8}
                    y={top + 0.2}
                    width="6.7"
                    height="0.2"
                    fill="rgb(207 198 182)"
                  />
                  {[0, 1, 2, 3].map((r) => (
                    <g
                      key={r}
                      className="pv-pulse"
                      style={pv({ '--pv-at': `${600 + (c * 8 + s * 4 + r) * 60}ms` })}
                    >
                      <rect
                        x={x}
                        y={top + 2 + r * 3}
                        width={4 + ((r + c) % 3)}
                        height="0.8"
                        rx="0.3"
                        fill={INK}
                      />
                      <rect
                        x={x + 4.6 + ((r + c) % 3)}
                        y={top + 2.2 + r * 3}
                        width="1.4"
                        height="0.5"
                        rx="0.2"
                        fill={ACCENT}
                      />
                      <rect
                        x={x + 10.3}
                        y={top + 2 + r * 3}
                        width="1.2"
                        height="0.8"
                        rx="0.3"
                        fill={INK}
                      />
                      <rect
                        x={x}
                        y={top + 3.2 + r * 3}
                        width="8"
                        height="0.5"
                        rx="0.2"
                        fill={MUTED}
                      />
                    </g>
                  ))}
                </g>
              );
            }),
          )}
          <rect x="27.5" y="42" width="25" height="0.2" fill="rgb(207 198 182)" />
          <rect x="33" y="43.2" width="14" height="0.6" rx="0.3" fill={MUTED} />
          <rect x="35" y="44.6" width="10" height="0.6" rx="0.3" fill={INK} />
        </svg>
      );
    default:
      return null;
  }
}
