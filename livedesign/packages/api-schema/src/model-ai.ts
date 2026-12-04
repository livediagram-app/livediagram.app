// Model AI on the wire (docs/specs/032-model/model-ai.md; blueprint model-ai.md "The wire"): what the editor sends
// `POST /api/model-ai` and what it answers, the bounds, every refusal's fixed words, the part as it is sent (the shape
// `change_pages`' `model` op takes), and the Changes box's lines in plain words. Pure: shared by the api and the
// editor.
import {
  DEFAULT_PLATE,
  SHAPE_NAMES,
  SURFACES,
  plateOf,
  surfaceOf,
  type Model,
  type Part,
  type PlateId,
  type SurfaceId,
} from '@livedesign/model-engine';
import { partSummary } from './pages-summary';
import type { ModelPartSummary } from './pages';

/** The longest instruction: Ask's question cap, as Plan AI's. */
export const MODEL_AI_INSTRUCTION_MAX = 1000;
/** The most characters of the model's JSON a turn sends: about 12,000 tokens. The model is never cut. */
export const MODEL_AI_MODEL_MAX = 40_000;
/** The earlier turns sent, and each one's reply cut to. */
export const MODEL_AI_TURNS_MAX = 4;
export const MODEL_AI_TURN_REPLY_MAX = 1000;
/** The longest words a reply shows. */
export const MODEL_AI_REPLY_MAX = 2000;
/** The request body's bound: the model's 40,000 and the turns and fields around it. */
export const MODEL_AI_BODY_MAX = 64 * 1024;
/** The Changes box's lines before "and n more changes". */
export const MODEL_AI_LINES_MAX = 12;
/** What the model may write on a key: a whole parts list of about 100 parts (built-in AI keeps its own 2,000). */
export const MODEL_AI_MAX_TOKENS = 8000;
/** How long one ask may take on built-in AI (a key's thinking model gets the keyed wait). */
export const MODEL_AI_BUILT_IN_TIMEOUT_MS = 20_000;

/** Who is asking, by the design's grant: an Editor's change is made, anyone else's is not. */
export type ModelAiRole = 'edit' | 'participate' | 'view';

/** A part as it is sent: what an agent reads, with a text part's face and an imported model's mesh. */
export type ModelAiPart = ModelPartSummary & Partial<Pick<Part, 'font' | 'mesh'>>;

/** The model as it is sent: its plate, its surface when it names one, its parts. */
export type ModelAiModel = { plate: PlateId; surface?: SurfaceId; parts: ModelAiPart[] };

/** One earlier turn, as sent. */
export type ModelAiTurn = { instruction: string; reply: string };

export type ModelAiRequest = {
  designId: string;
  instruction: string;
  model: ModelAiModel;
  turns?: ModelAiTurn[];
  teamId?: string;
  ai?: 'built-in';
};

/** The change the AI asked for, as read: the whole parts list when it set them, and the plate and surface when it set
 *  them. A drawing it kept by its id comes without its outline, for the editor to keep its own. */
export type ModelAiChange = { parts?: Part[]; plate?: PlateId; surface?: SurfaceId };

export type ModelAiResponse = {
  reply: string;
  change: ModelAiChange | null;
  // The AI answered a change the role may not make, and it was left out.
  dropped: boolean;
  // Which AI answered: `built-in`, or a key's provider.
  provider: string;
  role: ModelAiRole;
};

export const MODEL_AI_ERRORS = [
  'model_ai_needs_account',
  'model_ai_invalid',
  'model_ai_too_big',
  'model_ai_no_access',
  'model_ai_unavailable',
  'model_ai_built_in_limit',
  'model_ai_failed',
  'model_ai_unreadable',
  'ai_key_failed',
  'ai_credits_used',
  'ask_by_others_limit',
] as const;
export type ModelAiError = (typeof MODEL_AI_ERRORS)[number];

/** Every refusal's fixed words (docs/specs/032-model/model-ai.md "Refusals"). */
export const MODEL_AI_WORDS = {
  needsAccount: 'Sign in to use AI.',
  noAccess: 'You can’t use AI on this design.',
  empty: 'Say what you’d like to ask or change.',
  tooLong: `That’s more than ${MODEL_AI_INSTRUCTION_MAX.toLocaleString('en')} characters.`,
  invalid: 'That couldn’t be read. Try again.',
  tooBig: 'This model is too big for AI to work on at once.',
  notSetUp: 'AI isn’t set up here.',
  failed: 'The AI couldn’t answer just now. Try again in a moment.',
  unreadable: 'The AI’s answer couldn’t be read. Try saying it another way.',
  loading: 'This model is still loading. Try again in a moment.',
  movedOn: 'The model changed before the answer came back, so nothing was changed. Ask again.',
  locked: 'This page is locked, so nothing was changed.',
  editorOnly: 'Only an Editor can change the model.',
  offline: 'That didn’t work. Check your connection and try again.',
  drawingsLost: (n: number) =>
    n === 1
      ? '1 drawing couldn’t be kept, so it was left out.'
      : `${n} drawings couldn’t be kept, so they were left out.`,
} as const;

/** A stored part as it is sent: no drawing, no mirror (a part kept by its id keeps both). */
export function modelAiPart(p: Part): ModelAiPart {
  return {
    ...partSummary(p),
    ...(p.font ? { font: p.font } : {}),
    ...(p.mesh ? { mesh: p.mesh } : {}),
  };
}

/** A model as it is sent. */
export function modelAiModel(model: Model): ModelAiModel {
  return {
    plate: model.plate ?? DEFAULT_PLATE,
    ...(model.surface ? { surface: model.surface } : {}),
    parts: model.parts.map(modelAiPart),
  };
}

// ---- The Changes box ---------------------------------------------------------------------------------------------

/** One line of the Changes box. */
export type ModelAiLine = { text: string; ok: boolean };

/** A part in words: its shape's name, then its name or its words in quotes. */
export function partWords(p: Pick<Part, 'shape' | 'name' | 'text'>): string {
  const label = p.name ?? (p.shape === 'text' ? p.text : undefined);
  return label ? `${SHAPE_NAMES[p.shape]} “${label}”` : SHAPE_NAMES[p.shape];
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// What can change on a part, in the order a line names them; each read from the stored part.
const ASPECTS: readonly [string, (p: Part) => unknown][] = [
  ['size', (p) => p.size],
  ['place', (p) => p.at],
  ['turn', (p) => p.turn ?? [0, 0, 0]],
  ['colour', (p) => p.colour],
  ['solid or hole', (p) => !!p.hole],
  ['group', (p) => p.group ?? null],
  ['name', (p) => p.name ?? null],
  ['text', (p) => p.text ?? null],
  ['font', (p) => p.font ?? null],
  ['shape', (p) => p.shape],
  ['shape settings', (p) => [p.radius, p.sides, p.top, p.wall, p.thickness]],
  // A text part's letters follow its words and face; a drawing's outline is its own.
  ['drawing', (p) => (p.shape === 'outline' ? p.outline : null)],
];

/** What changed between the model before a turn and after it, a line each (spec "The panel"): parts added, removed
 *  and changed, then the plate and the surface. Past MODEL_AI_LINES_MAX the last line counts the rest. Linear in the
 *  parts. */
export function modelAiLines(before: Model, after: Model): ModelAiLine[] {
  const was = new Map(before.parts.map((p) => [p.id, p]));
  const now = new Set(after.parts.map((p) => p.id));
  const texts: string[] = [];
  for (const p of after.parts) {
    const old = was.get(p.id);
    if (!old) {
      texts.push(`Added ${partWords(p)}`);
      continue;
    }
    const changed = ASPECTS.filter(([, read]) => !same(read(old), read(p))).map(([name]) => name);
    if (changed.length) texts.push(`Changed ${partWords(old)}: ${changed.join(', ')}`);
  }
  for (const p of before.parts) if (!now.has(p.id)) texts.push(`Removed ${partWords(p)}`);
  const plate = plateOf(after);
  if (plateOf(before) !== plate) texts.push(`Set the plate to ${plate.label}`);
  const surface = surfaceOf(after);
  if (surfaceOf(before) !== surface) texts.push(`Set the surface to ${SURFACES[surface].label}`);
  const shown =
    texts.length > MODEL_AI_LINES_MAX
      ? [
          ...texts.slice(0, MODEL_AI_LINES_MAX - 1),
          `and ${texts.length - MODEL_AI_LINES_MAX + 1} more changes`,
        ]
      : texts;
  return shown.map((text) => ({ text, ok: true }));
}
