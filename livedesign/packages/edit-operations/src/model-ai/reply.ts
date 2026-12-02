// Model AI's reply read (docs/specs/032-model/model-ai.md "What it may change"; blueprint model-ai.md "The ask and the
// reader"): its words cleaned, and its `model` read by the reader `change_pages`' `model` op goes through
// (readModelFields, applyModelChange), so the bounds, ids, the mesh rule and the refusals are an agent's. A role that
// may not change the model has its change dropped unread. A reply that does not read is refused with the reader's
// words, for one more ask. Pure and linear in the reply.
import { dropForeignLinks, readAiReply } from '@liveworkspace/automations';
import { isRecord } from '@livedesign/design';
import type { Model } from '@livedesign/model-engine';
import { MODEL_AI_REPLY_MAX, type ModelAiChange } from '@livedesign/api-schema';
import { applyModelChange, readModelFields } from '../pages/model-parts';
import type { ModelAiAsk } from './request';

/** The reply read: its words and the change it asked for (null for none), and whether a change was left out because
 *  the role may not make it; or the reader's words when it does not read. */
export type ModelAiRead =
  | { answer: { reply: string; change: ModelAiChange | null; dropped: boolean } }
  | { refused: string };

// The most of a reply read: an 8,000-token reply is about 32,000 characters.
const REPLY_READ_MAX = 64_000;
// The path a drawing kept by its id is read with: its own outline stays the editor's.
const STAND_IN_PATH = 'M0 0H1V1H0Z';
const MODEL_KEYS = ['parts', 'plate', 'surface'];

const bad = (message: string): never => {
  throw new Error(message);
};

/** The words to show: control characters out (a line break kept), links the instruction lacks out, cut. */
function wordsOf(v: unknown, own: string): string | null {
  if (typeof v !== 'string') return null;
  const plain = v.replace(/[^\P{Cc}\n]/gu, ' ');
  return dropForeignLinks(plain, own).trim().slice(0, MODEL_AI_REPLY_MAX);
}

/** The reply's `model`, read as an agent's `model` change is, then made on the model as sent (for its refusals). */
function changeOf(raw: unknown, ask: ModelAiAsk): ModelAiChange {
  if (!isRecord(raw)) return bad('"model" is null, or an object with "parts".');
  for (const key of Object.keys(raw))
    if (!MODEL_KEYS.includes(key))
      bad(`"model" takes no "${key}" (it takes ${MODEL_KEYS.join(', ')}).`);
  if (raw.parts === undefined && raw.plate === undefined && raw.surface === undefined)
    bad('"model" sets "parts" (the whole list), "plate", "surface", or more than one.');
  // A drawing kept by its id with no path keeps its own outline: read with a stand-in, answered without one.
  const drawings = new Set(ask.model.parts.filter((p) => p.shape === 'outline').map((p) => p.id));
  const kept = new Set<number>();
  const parts = Array.isArray(raw.parts)
    ? raw.parts.map((p: unknown, i) => {
        if (
          !isRecord(p) ||
          p.shape !== 'outline' ||
          p.path !== undefined ||
          typeof p.id !== 'string' ||
          !drawings.has(p.id)
        )
          return p;
        kept.add(i);
        return { ...p, path: STAND_IN_PATH };
      })
    : raw.parts;
  const fields = readModelFields({ ...raw, parts }, bad);
  // The model as sent, for the mesh rule and the plate's surfaces (only shapes, meshes and the plate are read).
  const sent: Model = {
    parts: ask.model.parts,
    plate: ask.model.plate,
    ...(ask.model.surface ? { surface: ask.model.surface } : {}),
  };
  const made = applyModelChange(sent, fields);
  if ('refused' in made) bad(made.refused);
  return {
    ...(fields.parts
      ? {
          parts: fields.parts.map((p, i) => {
            if (!kept.has(i)) return p;
            const { outline: _standIn, ...own } = p;
            return own;
          }),
        }
      : {}),
    ...(fields.plate ? { plate: fields.plate } : {}),
    ...(fields.surface ? { surface: fields.surface } : {}),
  };
}

/** A reply read against its ask. */
export function readModelAi(text: string, ask: ModelAiAsk): ModelAiRead {
  const reply = readAiReply(text.slice(0, REPLY_READ_MAX));
  if (!reply)
    return { refused: 'The reply must be one JSON object: {"reply": "...", "model": null}.' };
  const words = wordsOf(reply['reply'], ask.instruction);
  if (words === null) return { refused: '"reply" is the words to show the person, a string.' };
  const raw = reply['model'] ?? null;
  if (raw === null) {
    if (!words) return { refused: 'Say something in "reply", or change the model.' };
    return { answer: { reply: words, change: null, dropped: false } };
  }
  // Only an Editor's change is read; anyone else's is left out, said by the editor.
  if (ask.role !== 'edit') return { answer: { reply: words, change: null, dropped: true } };
  try {
    return { answer: { reply: words, change: changeOf(raw, ask), dropped: false } };
  } catch (e) {
    // The reader's own words (bad above is all that throws there).
    return { refused: (e as Error).message };
  }
}
