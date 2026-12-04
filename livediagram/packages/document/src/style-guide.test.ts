import { describe, expect, it } from 'vitest';
import { FINISHES } from '@liveworkspace/element-model/finish';
import { FONTS } from '@liveworkspace/model-core/fonts';
import { THEMES } from '@liveworkspace/element-model/themes';
import {
  DIAGRAM_FINISH_GUIDE,
  DIAGRAM_FONT_GUIDE,
  DIAGRAM_LOOK_IDS,
  DIAGRAM_LOOKS,
  DIAGRAM_THEME_GUIDE,
  diagramLookById,
  diagramStyleGuideMarkdown,
  pickDiagramLookByWords,
} from './style-guide';

describe('diagram style guide', () => {
  it('describes every theme, finish and typeface, and nothing else', () => {
    expect(Object.keys(DIAGRAM_THEME_GUIDE).sort()).toEqual(THEMES.map((t) => t.id).sort());
    expect(Object.keys(DIAGRAM_FONT_GUIDE).sort()).toEqual(FONTS.map((f) => f.id).sort());
    expect(Object.keys(DIAGRAM_FINISH_GUIDE).sort()).toEqual([...FINISHES].sort());
  });

  it('builds every look from real parts, one look an id, in the ids order', () => {
    expect(DIAGRAM_LOOKS.map((l) => l.id)).toEqual([...DIAGRAM_LOOK_IDS]);
    for (const look of DIAGRAM_LOOKS) {
      expect(DIAGRAM_THEME_GUIDE[look.theme], look.id).toBeDefined();
      expect(FINISHES, look.id).toContain(look.finish);
      if (look.font !== undefined) expect(DIAGRAM_FONT_GUIDE[look.font], look.id).toBeDefined();
      expect(diagramLookById(look.id)).toBe(look);
    }
    expect(diagramLookById('nope')).toBeUndefined();
  });

  it('dresses system diagrams formally and workshops by hand', () => {
    expect(diagramLookById('architecture')).toMatchObject({ finish: 'professional' });
    expect(diagramLookById('workshop')?.finish).toBe('marker');
    expect(diagramLookById('draft')?.finish).toBe('sketch');
  });

  it('picks a look for the words', () => {
    expect(pickDiagramLookByWords('AWS architecture: API gateway and database')?.id).toBe(
      'architecture',
    );
    expect(pickDiagramLookByWords('Team retro brainstorm')?.id).toBe('workshop');
    expect(pickDiagramLookByWords('zzz')).toBeUndefined();
  });

  it('writes every option into the Markdown', () => {
    const md = diagramStyleGuideMarkdown({ theme: (id) => id, font: (id) => id });
    for (const id of [...DIAGRAM_LOOK_IDS, ...FINISHES, ...FONTS.map((f) => f.id)])
      expect(md).toContain(`\`${id}\``);
    expect(md).toContain('the finish’s own');
  });
});
