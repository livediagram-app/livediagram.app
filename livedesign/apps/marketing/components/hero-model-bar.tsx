// What the Model scene's Palette strip offers (docs/specs/032-model/model-pages.md "The 3D tools"): on a model
// page the 3D tools stand in the strip in place of Pages' categories, Basic, Text, Symbols, Holes, Fixings and
// Objects, each its glyph and its one-word name. The glyphs are drawn as the editor's (apps/live
// components/model/model-icons.tsx and model-catalogue.tsx), on the same 24-unit frame and stroke, since the
// marketing site cannot import the editor's own. The strip is ToolbarStrip (hero-editor-chrome.tsx).

import type { ReactNode } from 'react';
import type { BarCategory } from './hero-pages-bar';

const Svg = ({ children }: { children: ReactNode }) => (
  <svg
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

const BasicIcon = () => (
  <Svg>
    <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
    <path d="M4 7.5 12 12l8-4.5M12 12v9" />
  </Svg>
);
const TextIcon = () => (
  <Svg>
    <path d="M5 6V4h14v2M12 4v16M9 20h6" />
  </Svg>
);
const SymbolsIcon = () => (
  <Svg>
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />
  </Svg>
);
const HolesIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="7" strokeDasharray="2.5 2" />
  </Svg>
);
const FixingsIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="3.5" />
  </Svg>
);
const ObjectsIcon = () => (
  <Svg>
    <path d="M4 9 12 5l8 4v8l-8 4-8-4ZM4 9l8 4 8-4M12 13v8M8 7l8 4" />
  </Svg>
);

// One band, as the 3D tools sit in the strip.
export const MODEL_BAR: readonly (readonly BarCategory[])[] = [
  [
    { key: 'basic', label: 'Basic', Icon: BasicIcon },
    { key: 'text', label: 'Text', Icon: TextIcon },
    { key: 'symbols', label: 'Symbols', Icon: SymbolsIcon },
    { key: 'holes', label: 'Holes', Icon: HolesIcon },
    { key: 'fixings', label: 'Fixings', Icon: FixingsIcon },
    { key: 'objects', label: 'Objects', Icon: ObjectsIcon },
  ],
];
