import { describe, expect, it, vi } from 'vitest';
import { diagramLookById } from '@livediagram/document';
import { lookIssue, resolveTabLook, styleIssue } from './tab-look';

// docs/specs/011-theme/style-guide.md "The look an agent leaves out": explicit choices always win.
const picked = (id: string) => () => ({ look: diagramLookById(id)!, reasons: ['because'] });

describe('a "default" font', () => {
  it('sets no font on a new tab, the rest of the look as named', () => {
    const look = resolveTabLook({ style: 'architecture', font: 'default' }, null);
    expect(look).not.toHaveProperty('font');
    expect(look.theme).toBe('steel');
  });
});

describe('resolveTabLook', () => {
  it('fills what the call leaves out from the picked look and says so', () => {
    const look = resolveTabLook({}, picked('architecture'));
    expect(look).toMatchObject({ theme: 'steel', finish: 'professional', font: 'inter' });
    expect(look.line).toMatch(/^architecture \(steel, professional, Inter\): because\. Change it/);
  });

  it('keeps every part the call names over the pick', () => {
    expect(
      resolveTabLook({ theme: 'forest', font: 'caveat' }, picked('architecture')),
    ).toMatchObject({ theme: 'forest', finish: 'professional', font: 'caveat' });
  });

  it('does not pick when the call names a style or all three parts', () => {
    const pick = vi.fn(picked('architecture'));
    expect(resolveTabLook({ style: 'workshop', finish: 'sketch' }, pick)).toEqual({
      theme: 'sand',
      finish: 'sketch',
    });
    expect(resolveTabLook({ theme: 'mono', finish: 'marker', font: 'inter' }, pick)).toEqual({
      theme: 'mono',
      finish: 'marker',
      font: 'inter',
    });
    expect(pick).not.toHaveBeenCalled();
  });

  it('picks for "auto" as for no style', () => {
    expect(resolveTabLook({ style: 'auto' }, picked('mind-map'))).toMatchObject({
      theme: 'rainbow',
      finish: 'marker',
    });
  });

  it('leaves the plain defaults unset, unless the call names them', () => {
    expect(resolveTabLook({}, picked('everyday'))).toEqual({
      line: expect.stringMatching(/^everyday/),
    });
    expect(
      resolveTabLook({ theme: 'brand', finish: 'flexible' }, picked('everyday')),
    ).toMatchObject({ theme: 'brand', finish: 'flexible' });
  });

  it('dresses a tab that keeps its own design only as the call names', () => {
    expect(resolveTabLook({}, null)).toEqual({});
    expect(resolveTabLook({ style: 'business' }, null)).toEqual({
      theme: 'indigo',
      finish: 'professional',
      font: 'inter',
    });
  });
});

describe('lookIssue', () => {
  it('names an unknown style, theme, finish or font with the valid ones', () => {
    expect(styleIssue('fancy')).toMatch(/^Unknown style "fancy"\. Valid styles: architecture, uml/);
    expect(styleIssue('auto')).toBeNull();
    expect(lookIssue({ font: 'comic' })).toMatch(/^Unknown font "comic"\. Valid fonts: inter/);
    expect(lookIssue({ theme: 'nope' })).toMatch(/^Unknown theme "nope"/);
    expect(lookIssue({ style: 'architecture', theme: 'ocean', font: 'lora' })).toBeNull();
  });
});
