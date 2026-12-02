// `add` with a whole raw element, as the MCP's `ops` mode sends it
// (docs/specs/024-agents/blueprints/edit-operations.md "Operations"): taken as given, its geometry
// kept, its id kept when free. Finalise normalises and validates it.

import type { EditRejection } from '@livediagram/api-schema';
import { ELEMENT_FIELD_NAMES, type Element } from '@livediagram/document';
import { layerLockOf } from '../locks';
import { idTaken, unknownField } from '../rejections';
import { type EditState, isTaken, putElement, refuseLocked } from '../state';
import type { AddElementOperation } from '../types';
import { PROTOTYPE_KEYS } from '../vocabulary';

const fieldNamesOf = (type: unknown): readonly string[] =>
  typeof type === 'string' && Object.hasOwn(ELEMENT_FIELD_NAMES, type)
    ? ELEMENT_FIELD_NAMES[type as Element['type']]
    : [];

// A note or box added with no text size wears the one most of its kind on the tab wear, as a palette add does: a
// Touchpoints row of notes added beside a template's `sm` rows came in at the larger default, its text cut short.
function peerTextSize(state: EditState, raw: Record<string, unknown>): { textSize?: unknown } {
  if (raw.textSize !== undefined || (raw.type !== 'sticky' && raw.type !== 'shape')) return {};
  const counts = new Map<unknown, number>();
  for (const e of state.byId.values()) {
    if (e.type !== raw.type || !('textSize' in e) || e.textSize === undefined) continue;
    if (e.type === 'shape' && e.shape !== raw.shape) continue;
    counts.set(e.textSize, (counts.get(e.textSize) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? { textSize: top[0] } : {};
}

export function applyAdd(
  state: EditState,
  { element: raw }: AddElementOperation,
  operation: number,
): EditRejection | null {
  const prototypeKey = Object.keys(raw).find((key) => PROTOTYPE_KEYS.has(key));
  if (prototypeKey !== undefined)
    return unknownField(
      operation,
      typeof raw.type === 'string' ? raw.type : 'element',
      prototypeKey,
      fieldNamesOf(raw.type),
    );
  const id = typeof raw.id === 'string' && raw.id !== '' ? raw.id : state.makeId();
  if (isTaken(state, id)) {
    const holder = state.byId.get(id) ?? state.before.get(id)!;
    return idTaken(operation, holder, new Set([...state.before.keys(), ...state.byId.keys()]));
  }
  const el = { ...raw, ...peerTextSize(state, raw), id } as Element;
  const layerLock = layerLockOf(state.tab.layers, el.layerId);
  if (layerLock) return refuseLocked(state, 'add', operation, el, layerLock);
  putElement(state, el, operation);
  if (!state.created.includes(id)) state.created.push(id);
  return null;
}
