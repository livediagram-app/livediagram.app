// Where Real 3D lays the live wall screens (docs/specs/008-canvas/3d-engine.md "A live wall screen shows its page"):
// the layer under the scene's canvas that a Plan Board's or a Screen's face portals its page into (WallScreenSlot),
// and the attributes the scene's frame loop reads off each slot. A module store, as placing-piece.ts is: the faces sit
// deep in the element layer and the scene is loaded on its own, so neither threads props to the other. No three.js
// here: the faces are in the editor's first load.

import { useSyncExternalStore } from 'react';
import { createStateStore } from '@liveworkspace/workbench/lib/state-store';

/** The layer the slots are portalled into, or null while no 3D scene draws (an export, a test, a frame of its own). */
export const wallScreenHost = createStateStore<HTMLElement | null>(null);

export function useWallScreenHost(): HTMLElement | null {
  return useSyncExternalStore(wallScreenHost.subscribe, wallScreenHost.get, () => null);
}

/** A slot's attributes: its element, its layout width, and whether it shows something yet. */
export const WALL_SLOT_ATTR = 'data-wall-screen';
export const WALL_SLOT_WIDTH_ATTR = 'data-wall-screen-width';
export const WALL_SLOT_SHOW_ATTR = 'data-wall-show';

/** What the frame loop reads off one slot, or null for a node that is not a slot. */
export function readSlot(node: Element): { id: string; width: number; show: boolean } | null {
  const id = node.getAttribute(WALL_SLOT_ATTR);
  const width = Number(node.getAttribute(WALL_SLOT_WIDTH_ATTR));
  if (!id || !(width > 0)) return null;
  return { id, width, show: node.hasAttribute(WALL_SLOT_SHOW_ATTR) };
}
