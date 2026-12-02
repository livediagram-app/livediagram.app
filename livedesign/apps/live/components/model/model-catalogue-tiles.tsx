'use client';

// The 3D palette's tile makers (docs/specs/032-model/model-pages.md "The 3D tools"), shared by the catalogue and its
// ready-made Objects.
import type { ReactNode } from 'react';
import * as act from '@/lib/model-editor/model-actions';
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
