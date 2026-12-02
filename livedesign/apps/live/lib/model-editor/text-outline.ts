// A text part's letters (docs/specs/032-model/model-pages.md "The 3D tools" Text): its words in its display face, outlined.
import { DISPLAY_FONTS } from '@livedesign/design';
import { embeddedFontFaces } from '@/lib/export-fonts';
import { outlineOfText, type MadeOutline } from './outlines';

// The face a text part is set in when it names none: heavy, so the letters print strong.
export const DEFAULT_TEXT_FONT = 'archivo-black';

// The faces the Part panel offers for 3D text: bold display faces whose strokes stay thick enough to print.
export const MODEL_TEXT_FONTS = [
  'archivo-black',
  'anton',
  'bebas-neue',
  'fredoka',
  'titan-one',
  'bungee',
  'righteous',
  'alfa-slab-one',
  'black-ops-one',
  'lobster',
  'pacifico',
  'rubik-mono-one',
] as const;

export const fontOf = (fontId: string | undefined) =>
  DISPLAY_FONTS.find((f) => f.id === (fontId ?? DEFAULT_TEXT_FONT)) ?? DISPLAY_FONTS[0]!;

/** A text part's letters as an outline, in its face. */
export async function textPartOutline(
  text: string,
  fontId: string | undefined,
): Promise<MadeOutline | null> {
  const id = fontId ?? DEFAULT_TEXT_FONT;
  const faces = await embeddedFontFaces([id]).catch(() => ({ css: '', missing: [] }));
  return outlineOfText(text, fontOf(id).stack, faces.css);
}
