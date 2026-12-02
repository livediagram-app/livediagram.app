// The export dialog's per-format preview glyphs (little themed file /
// image chips), split out of ExportTabDialog the same way the other
// per-surface icon files are. The type-only import back into the
// dialog file is the usual host pattern.

import type { Format } from './ExportTabDialog';

export function FormatIcon({ kind }: { kind: Format }) {
  switch (kind) {
    case 'model':
      // A block on a build plate, seen from above and to one side.
      return (
        <svg width="32" height="26" viewBox="0 0 32 26" aria-hidden>
          <path
            d="M2 18 16 11l14 7-14 7Z"
            fill="rgb(241 245 249)"
            stroke="rgb(148 163 184)"
            strokeWidth="1"
          />
          <path d="M9 17V8l7-3.5L23 8v9l-7 3.5Z" fill="rgb(251 146 60)" />
          <path d="M9 8l7 3.5L23 8l-7-3.5Z" fill="rgb(253 186 116)" />
          <path d="M16 11.5V20.5L23 17V8Z" fill="rgb(234 88 12)" />
        </svg>
      );
    case 'photo':
      // A picture: hills under a sun, a layer stack in its corner.
      return (
        <svg width="32" height="24" viewBox="0 0 32 24" aria-hidden>
          <rect
            x="1"
            y="1"
            width="30"
            height="22"
            rx="2.5"
            fill="rgb(224 242 254)"
            stroke="rgb(56 189 248)"
            strokeWidth="1.25"
          />
          <circle cx="23" cy="7.5" r="2.6" fill="rgb(252 211 77)" />
          <path d="M2 19 L10 11 L16 16 L21 12 L30 19 V22 H2 Z" fill="rgb(16 185 129)" />
          <rect x="4" y="4" width="8" height="2.2" rx="0.8" fill="rgb(255 255 255)" />
          <rect x="4" y="7" width="8" height="2.2" rx="0.8" fill="rgb(14 165 233)" />
        </svg>
      );
    case 'logo-kit':
      // A square artboard with a mark on it, and the .zip it comes in.
      return (
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
          <rect
            x="1"
            y="1"
            width="26"
            height="26"
            rx="4"
            fill="rgb(236 254 255)"
            stroke="rgb(34 211 238)"
            strokeWidth="1.25"
          />
          <circle cx="14" cy="12" r="5.5" fill="rgb(6 182 212)" />
          <circle cx="14" cy="12" r="2.2" fill="rgb(236 254 255)" />
          <rect x="8" y="20" width="12" height="2.5" rx="1.25" fill="rgb(14 116 144)" />
        </svg>
      );
    case 'pdf':
      return (
        <svg width="22" height="28" viewBox="0 0 22 28" aria-hidden>
          <path
            d="M3 1h11l5 5v20a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z"
            fill="rgb(254 226 226)"
            stroke="rgb(248 113 113)"
            strokeWidth="1.25"
          />
          <text
            x="11"
            y="20"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="7"
            fontWeight="700"
            fill="rgb(190 18 60)"
          >
            PDF
          </text>
        </svg>
      );
    case 'png':
      return (
        <svg width="32" height="22" viewBox="0 0 32 22" aria-hidden>
          <rect
            x="1"
            y="1"
            width="30"
            height="20"
            rx="2"
            fill="rgb(219 234 254)"
            stroke="rgb(147 197 253)"
            strokeWidth="1.25"
          />
          <circle cx="9" cy="9" r="2.5" fill="rgb(251 191 36)" />
          <path d="M2 18l8-8 6 6 4-4 10 8" stroke="rgb(59 130 246)" strokeWidth="1.5" fill="none" />
        </svg>
      );
    case 'svg':
      return (
        <svg width="32" height="22" viewBox="0 0 32 22" aria-hidden>
          <rect
            x="1"
            y="1"
            width="30"
            height="20"
            rx="2"
            fill="rgb(220 252 231)"
            stroke="rgb(134 239 172)"
            strokeWidth="1.25"
          />
          <text
            x="16"
            y="15"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="9"
            fontWeight="600"
            fill="rgb(21 128 61)"
          >
            SVG
          </text>
        </svg>
      );
    case 'file':
      return (
        <svg width="34" height="20" viewBox="0 0 34 20" aria-hidden>
          <rect
            x="1"
            y="1"
            width="32"
            height="18"
            rx="2"
            fill="none"
            stroke="rgb(148 163 184)"
            strokeWidth="1.25"
          />
          <text
            x="17"
            y="14"
            textAnchor="middle"
            fontFamily="system-ui, sans-serif"
            fontSize="9"
            fontWeight="600"
            fill="rgb(71 85 105)"
          >
            json
          </text>
        </svg>
      );
  }
}
