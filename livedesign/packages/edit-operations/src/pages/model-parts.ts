// An agent's model parts read strictly (docs/specs/032-model/model-pages.md "Agents"): a misspelt field is refused by
// name, as every Pages field is; what is read is then settled as the editor reads a part (ranges clamped). A drawing
// takes SVG path data (`path`), turned into its outline here; a text part's outline is drawn by the editor the first
// time it opens.
import {
  MODEL_MAX_PARTS,
  PART_SHAPES,
  PLATES,
  newPartId,
  outlineFromPaths,
  parsePart,
  type Part,
  type PlateId,
} from '@livedesign/model-engine';
import { isRecord } from '@livedesign/design';

const PART_KEYS = [
  'id',
  'shape',
  'size',
  'at',
  'turn',
  'hole',
  'colour',
  'group',
  'name',
  'radius',
  'sides',
  'top',
  'wall',
  'thickness',
  'text',
  'font',
  'path',
  'mesh',
];

// The longest path data a drawing part takes.
const PATH_MAX = 50_000;

type Bad = (message: string) => never;

const vec = (v: unknown, field: string, bad: Bad): [number, number, number] => {
  if (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n))
  )
    return v as [number, number, number];
  return bad(`"${field}" is three numbers in mm: [x, y, z].`);
};

/** The parts an agent sent, read in order; their ids kept where valid and unique, else new ones. */
export function readModelParts(v: unknown, bad: Bad): Part[] {
  if (!Array.isArray(v)) return bad('"parts" is a list of parts.');
  if (v.length > MODEL_MAX_PARTS) return bad(`A model holds at most ${MODEL_MAX_PARTS} parts.`);
  const taken = new Set<string>();
  return v.map((raw, i) => {
    const where = `Part ${i + 1}`;
    const no: Bad = (m) => bad(`${where}: ${m}`);
    if (!isRecord(raw)) return no('a part is an object with a "shape" and a "size".');
    for (const key of Object.keys(raw))
      if (!PART_KEYS.includes(key))
        no(`a part takes no "${key}" (it takes ${PART_KEYS.join(', ')}).`);
    if (typeof raw.shape !== 'string' || !(PART_SHAPES as readonly string[]).includes(raw.shape))
      return no(`"shape" is one of ${PART_SHAPES.join(', ')}.`);
    const size = vec(raw.size, 'size', no);
    const at = raw.at === undefined ? [0, 0, 0] : vec(raw.at, 'at', no);
    const turn = raw.turn === undefined ? undefined : vec(raw.turn, 'turn', no);
    if (raw.hole !== undefined && typeof raw.hole !== 'boolean') no('"hole" is true or false.');
    if (
      raw.colour !== undefined &&
      (typeof raw.colour !== 'string' || !/^#[0-9a-f]{6}$/i.test(raw.colour))
    )
      no('"colour" is a hex colour such as #3b82f6.');
    let outline: Part['outline'];
    if (raw.shape === 'outline') {
      if (typeof raw.path !== 'string' || raw.path.length > PATH_MAX)
        return no(`a drawing takes "path": SVG path data, up to ${PATH_MAX} characters.`);
      const read = outlineFromPaths([{ d: raw.path }]);
      if (!read) return no('"path" draws nothing closed: give it a filled shape.');
      outline = read.outline;
    } else if (raw.path !== undefined) no('"path" is a drawing’s (shape "outline") alone.');
    if (raw.shape === 'mesh' && typeof raw.mesh !== 'string')
      no('an imported model keeps its "mesh" as you read it: imports come from the editor.');
    else if (raw.mesh !== undefined && raw.shape !== 'mesh')
      no('"mesh" is an imported model’s alone.');
    if (raw.shape === 'text' && (typeof raw.text !== 'string' || !raw.text.trim()))
      no('text takes "text": its words.');
    const id =
      typeof raw.id === 'string' && /^[\w-]{1,64}$/.test(raw.id) && !taken.has(raw.id)
        ? raw.id
        : newPartId(taken);
    taken.add(id);
    const part = parsePart({
      ...raw,
      id,
      at,
      size,
      ...(turn ? { turn } : {}),
      hole: raw.hole === true,
      colour: typeof raw.colour === 'string' ? raw.colour.toLowerCase() : '#9ca3af',
      ...(outline ? { outline } : {}),
    });
    return part ?? no('it could not be read.');
  });
}

export const isPlate = (v: unknown): v is PlateId =>
  typeof v === 'string' && Object.hasOwn(PLATES, v);
