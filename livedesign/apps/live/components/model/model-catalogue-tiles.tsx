'use client';

// The 3D palette's tile makers (docs/specs/032-model/model-pages.md "The 3D tools"), shared by the catalogue and its
// ready-made Objects.
import type { ReactNode } from 'react';
import * as act from '@/lib/model-editor/model-actions';
import { DEFAULT_TEXT_FONT, textPartOutline } from '@/lib/model-editor/text-outline';
import type { ModelTile } from './model-catalogue';
import { Svg } from './model-icons';

// A tile's glyph, drawn in the palette's stroke.
export const glyph = (d: ReactNode) => <Svg size={22}>{d}</Svg>;

// Tiles under one subheading.
export const under = (section: string, tiles: ModelTile[]): ModelTile[] =>
  tiles.map((t) => ({ ...t, section }));

export const tile = (
  id: string,
  label: string,
  description: string,
  icon: ReactNode,
  add: ModelTile['add'],
  drags = true,
): ModelTile => ({ id, label, description, icon, add, drags });

export const piece = (
  id: string,
  label: string,
  description: string,
  icon: ReactNode,
  pieces: act.Piece[],
  opts: { land?: boolean } = {},
): ModelTile =>
  tile(id, label, description, icon, (view, at) =>
    act.addPieces(view, pieces, `Model${label.replace(/\W/g, '')}`, {
      at,
      name: pieces.length === 1 ? label : undefined,
      ...opts,
    }),
  );

// A hole tall enough to cut through most things it is dropped into, standing on the plate.
export const HOLE = { hole: true as const, colour: '#9ca3af' };

/** A ready-made thing with words standing on it (a key fob, a badge): the words drawn in the text face, then every
 *  piece added as one group. The words take `width` mm at most, and no more than `depth` mm front to back. */
export const wordsTile = (
  id: string,
  label: string,
  description: string,
  icon: ReactNode,
  base: act.Piece[],
  words: { text: string; width: number; depth: number; z: number; x?: number; y?: number },
): ModelTile =>
  tile(id, label, description, icon, async (view, at) => {
    const made = await textPartOutline(words.text, DEFAULT_TEXT_FONT);
    if (!made) return view.toast('The text could not be drawn. Try again in a moment.');
    const a = Math.max(0.05, Math.min(20, made.aspect));
    const w = Math.min(words.width, words.depth * a);
    act.addPieces(
      view,
      [
        ...base,
        {
          shape: 'text',
          text: words.text,
          font: DEFAULT_TEXT_FONT,
          outline: made.outline,
          size: [w, w / a, 1.2],
          offset: [words.x ?? 0, words.y ?? 0, words.z],
          // White words on the colour under them, to read and to print in a second filament.
          colour: '#f4f4f5',
        },
      ],
      `Model${label.replace(/\W/g, '')}`,
      { at },
    );
  });
