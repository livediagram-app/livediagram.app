// The look a new tab is dressed in (docs/specs/011-theme/style-guide.md "The look an agent leaves out"): what the call
// names wins, a named "style" fills the rest, and what is still left out the picker chooses from the diagram. Only the
// parts that differ from the plain default are set, so the everyday look leaves a tab exactly as before.
import {
  DEFAULT_FINISH,
  DEFAULT_SCHEME_ID,
  DIAGRAM_LOOK_IDS,
  diagramLookById,
  FONTS,
  isFinish,
  tabFontOf,
  tabStyleIssue,
  type DiagramLook,
  type Finish,
} from '@livediagram/document';
import { lookLine, type PickedLook } from './look-picker';

export type LookAsked = { style?: string; theme?: string; finish?: string; font?: string };

export type TabLook = {
  theme?: string;
  finish?: Finish;
  font?: string;
  // What the server picked and why, when it picked anything; absent when the call named the whole look.
  line?: string;
};

const fontLabel = (id: string) => FONTS.find((f) => f.id === id)?.label ?? id;

/** A named "style" that is no look, in words; null when it is one, "auto" or absent. */
export function styleIssue(style: string | undefined): string | null {
  if (style === undefined || style === 'auto' || diagramLookById(style)) return null;
  return `Unknown style "${style}". Valid styles: ${DIAGRAM_LOOK_IDS.join(', ')}, or "auto".`;
}

/** An unknown style, theme, finish or font, in words, before anything is written; null when all are known. */
export function lookIssue(asked: LookAsked): string | null {
  const style = styleIssue(asked.style);
  if (style) return style;
  const issue = tabStyleIssue({ theme: asked.theme, finish: asked.finish, font: asked.font });
  if (!issue) return null;
  const plural = { theme: 'themes', finish: 'finishes', font: 'fonts' }[issue.field];
  return `Unknown ${issue.field} "${String(asked[issue.field])}". Valid ${plural}: ${issue.valid.join(', ')}.`;
}

/**
 * The look to dress new tabs in. `pick` runs only when the call leaves a part out and names no style; null for tabs
 * that keep their own design (a template's) unless the call names it. Assumes lookIssue passed.
 */
export function resolveTabLook(asked: LookAsked, pick: (() => PickedLook) | null): TabLook {
  const named = asked.style && asked.style !== 'auto' ? diagramLookById(asked.style) : undefined;
  const complete =
    asked.theme !== undefined && asked.finish !== undefined && asked.font !== undefined;
  const picked = named || complete || !pick ? null : pick();
  const look: DiagramLook | undefined = named ?? picked?.look;
  const finish = asked.finish ?? look?.finish;
  const theme = asked.theme ?? look?.theme;
  const font = asked.font ?? look?.font;
  return {
    // A default the look brings is left unset, as before; one the call names is kept as named.
    ...(theme !== undefined && (asked.theme !== undefined || theme !== DEFAULT_SCHEME_ID)
      ? { theme }
      : {}),
    ...(finish !== undefined &&
    isFinish(finish) &&
    (asked.finish !== undefined || finish !== DEFAULT_FINISH)
      ? { finish }
      : {}),
    // "default" names the editor's own typeface: a new tab simply sets none.
    ...(font !== undefined && tabFontOf(font) ? { font } : {}),
    ...(picked
      ? {
          line: lookLine(
            picked,
            {
              ...(asked.theme !== undefined ? { theme: asked.theme } : {}),
              ...(asked.finish !== undefined ? { finish: asked.finish } : {}),
              ...(asked.font !== undefined ? { font: asked.font } : {}),
            },
            fontLabel,
          ),
        }
      : {}),
  };
}
