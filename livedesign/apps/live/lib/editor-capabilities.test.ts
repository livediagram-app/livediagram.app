import { describe, expect, it } from 'vitest';
import type { Element } from '@livedesign/design';
import { contentAddBlocked, resolveEditorCapabilities } from './editor-capabilities';

// docs/specs/013-workspace/share-roles.md "What a Participant changes", as the editor renders it.
const ME = 'a'.repeat(32);
const box = { x: 0, y: 0, width: 10, height: 10 };
const sticky = (extra: Record<string, unknown> = {}) =>
  ({ id: 's', type: 'sticky', ...box, ...extra }) as Element;
const shape = (extra: Record<string, unknown> = {}) =>
  ({ id: 'h', type: 'shape', shape: 'rectangle', ...box, ...extra }) as unknown as Element;

describe('resolveEditorCapabilities', () => {
  it('gives an Editor everything', () => {
    const can = resolveEditorCapabilities({ level: 'edit', adderKey: null });
    expect(can.takePart && can.addContent && can.planCards && can.sheetCells).toBe(true);
    expect(can.remove(shape()) && can.move(shape()) && can.recolour(shape())).toBe(true);
  });

  // Locks the role in as capabilities are added: every flag and every per-element check is false for a Viewer,
  // but reading a wireframe with Inspect and playing a prototype, which change nothing.
  it('gives a Viewer nothing at all, whatever the element', () => {
    const can = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    const els = [sticky(), sticky({ addedBy: ME }), shape(), shape({ shape: 'circle' })];
    for (const [key, value] of Object.entries(can)) {
      if (key === 'level' || key === 'inspect' || key === 'playPrototype') continue;
      if (typeof value === 'function') {
        for (const el of els) expect(value(el), key).toBe(false);
      } else expect(value, key).toBe(false);
    }
  });

  // docs/specs/007-editor/wireframe-pages.md "Share roles": Inspect is every role's.
  it('lets every role inspect', () => {
    for (const level of ['edit', 'participate', 'view'] as const) {
      expect(resolveEditorCapabilities({ level, adderKey: ME }).inspect, level).toBe(true);
    }
  });

  // docs/specs/007-editor/wireframe-pages.md "Share roles": screen links are content on an element; playing is
  // every role's.
  it('lets an Editor link any screen, a Participant its own unlocked work, a Viewer none; all play', () => {
    const editor = resolveEditorCapabilities({ level: 'edit', adderKey: null });
    const participant = resolveEditorCapabilities({ level: 'participate', adderKey: ME });
    const viewer = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    expect([editor.linkScreens(shape()), editor.linkScreens(shape({ locked: true }))]).toEqual([
      true,
      true,
    ]);
    expect(participant.linkScreens(shape({ addedBy: ME }))).toBe(true);
    expect(participant.linkScreens(sticky({ addedBy: ME, locked: true }))).toBe(false);
    expect(participant.linkScreens(shape())).toBe(false);
    expect(participant.linkScreens(sticky({ addedBy: 'b'.repeat(32) }))).toBe(false);
    expect(viewer.linkScreens(shape({ addedBy: ME }))).toBe(false);
    for (const can of [editor, participant, viewer]) expect(can.playPrototype).toBe(true);
  });

  it('gives photo pages to an Editor, a closer look to a Participant, nothing to a Viewer', () => {
    const editor = resolveEditorCapabilities({ level: 'edit', adderKey: null });
    const participant = resolveEditorCapabilities({ level: 'participate', adderKey: ME });
    const viewer = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    expect([editor.photoEdit, editor.photoInspect]).toEqual([true, true]);
    expect([participant.photoEdit, participant.photoInspect]).toEqual([false, true]);
    expect([viewer.photoEdit, viewer.photoInspect]).toEqual([false, false]);
  });

  it('gives model pages to an Editor alone: a Participant and a Viewer turn the view and export', () => {
    const editor = resolveEditorCapabilities({ level: 'edit', adderKey: null });
    const participant = resolveEditorCapabilities({ level: 'participate', adderKey: ME });
    const viewer = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    expect([editor.modelEdit, participant.modelEdit, viewer.modelEdit]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('gives a Viewer nothing', () => {
    const can = resolveEditorCapabilities({ level: 'view', adderKey: ME });
    expect(can.takePart || can.addContent || can.planCards || can.sheetCells).toBe(false);
    expect(
      can.writeText(sticky()) || can.move(sticky()) || can.remove(sticky({ addedBy: ME })),
    ).toBe(false);
  });

  it('lets a Participant write anywhere, move and recolour stickies, remove only its own', () => {
    const can = resolveEditorCapabilities({ level: 'participate', adderKey: ME });
    expect(can.takePart && can.addContent && can.planCards && can.sheetCells).toBe(true);
    expect(can.writeText(shape())).toBe(true);
    expect(can.writeText(shape({ locked: true }))).toBe(false);
    expect(can.move(sticky())).toBe(true);
    expect(can.move(shape())).toBe(false);
    expect(can.resize(sticky())).toBe(true);
    expect(can.resize(shape())).toBe(false);
    expect(can.resize(shape({ addedBy: ME }))).toBe(true);
    expect(can.resize(sticky({ locked: true }))).toBe(false);
    const text = { id: 'x', type: 'text', ...box } as Element;
    expect(can.move(text) || can.resize(text)).toBe(false);
    expect(can.move({ ...text, addedBy: ME } as Element)).toBe(true);
    expect(can.recolour(sticky())).toBe(true);
    expect(can.recolour(shape())).toBe(false);
    expect(can.remove(sticky())).toBe(false);
    expect(can.remove(sticky({ addedBy: 'b'.repeat(32) }))).toBe(false);
    expect(can.remove(sticky({ addedBy: ME }))).toBe(true);
    expect(can.remove(shape({ addedBy: ME }))).toBe(true);
    expect(can.remove(shape())).toBe(false);
    expect(can.remove(sticky({ addedBy: ME, locked: true }))).toBe(false);
  });

  it('adds nothing before the room has handed over its adder key', () => {
    const can = resolveEditorCapabilities({ level: 'participate', adderKey: null });
    expect(can.addContent).toBe(false);
    expect(can.remove(sticky({ addedBy: ME }))).toBe(false);
    expect(can.writeText(sticky())).toBe(true);
  });
});

// A Participant's content-adding gestures (docs/specs/013-workspace/share-roles.md "The Participant palette"): a
// sticky dragged from its palette landed nowhere while the placement helpers took the structural guard.
describe('contentAddBlocked', () => {
  const base = {
    participating: false,
    canAddContent: false,
    blocked: false,
    structureBlocked: true,
  };
  it('opens to a Participant that may add content', () => {
    expect(contentAddBlocked({ ...base, participating: true, canAddContent: true })).toBe(false);
  });
  it('keeps a Participant shut until it holds an adder key, and on a locked tab', () => {
    expect(contentAddBlocked({ ...base, participating: true, canAddContent: false })).toBe(true);
    expect(
      contentAddBlocked({ ...base, participating: true, canAddContent: true, blocked: true }),
    ).toBe(true);
  });
  it('keeps a Viewer shut, and lets an Editor through on the structural guard', () => {
    expect(contentAddBlocked(base)).toBe(true);
    expect(contentAddBlocked({ ...base, structureBlocked: false })).toBe(false);
  });
});
