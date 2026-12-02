// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { keysTakenElsewhere, modelKeyAction, type KeyLike } from './model-keys';

const key = (k: string, mods: Partial<KeyLike> = {}): KeyLike => ({
  key: k,
  shiftKey: false,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...mods,
});
const edit = { mirroring: false, step: 1, canEdit: true };

describe('modelKeyAction', () => {
  it('maps the tools to their keys', () => {
    expect(modelKeyAction(key('w'), edit)).toEqual({ do: 'mode', mode: 'move' });
    expect(modelKeyAction(key('E'), edit)).toEqual({ do: 'mode', mode: 'turn' });
    expect(modelKeyAction(key('r'), edit)).toEqual({ do: 'mode', mode: 'size' });
    expect(modelKeyAction(key('h'), edit)).toEqual({ do: 'hole' });
    expect(modelKeyAction(key('g', { metaKey: true }), edit)).toEqual({ do: 'group' });
    expect(modelKeyAction(key('g', { ctrlKey: true, shiftKey: true }), edit)).toEqual({
      do: 'ungroup',
    });
    expect(modelKeyAction(key('d', { metaKey: true }), edit)).toEqual({ do: 'duplicate' });
    expect(modelKeyAction(key('d'), edit)).toEqual({ do: 'drop' });
    expect(modelKeyAction(key('l'), edit)).toEqual({ do: 'align-menu' });
    expect(modelKeyAction(key('m'), edit)).toEqual({ do: 'mirror-menu' });
    expect(modelKeyAction(key('Backspace'), edit)).toEqual({ do: 'delete' });
    expect(modelKeyAction(key('Delete'), edit)).toEqual({ do: 'delete' });
    expect(modelKeyAction(key('a', { metaKey: true }), edit)).toEqual({ do: 'select-all' });
    expect(modelKeyAction(key('Escape'), edit)).toEqual({ do: 'clear' });
    expect(modelKeyAction(key('f'), edit)).toEqual({ do: 'fit' });
  });

  it('mirrors on X, Y or Z only just after M', () => {
    expect(modelKeyAction(key('y'), { ...edit, mirroring: true })).toEqual({
      do: 'mirror',
      axis: 1,
    });
    expect(modelKeyAction(key('y'), edit)).toBeNull();
  });

  it('nudges by the snap, ten times with Shift, 1 mm with snap off, up and down with the modifier', () => {
    expect(modelKeyAction(key('ArrowLeft'), { ...edit, step: 5 })).toEqual({
      do: 'nudge',
      delta: [-5, 0, 0],
    });
    expect(modelKeyAction(key('ArrowUp', { shiftKey: true }), edit)).toEqual({
      do: 'nudge',
      delta: [0, 10, 0],
    });
    expect(modelKeyAction(key('ArrowRight'), { ...edit, step: 0 })).toEqual({
      do: 'nudge',
      delta: [1, 0, 0],
    });
    expect(modelKeyAction(key('ArrowDown', { metaKey: true }), edit)).toEqual({
      do: 'nudge',
      delta: [0, 0, -1],
    });
  });

  it("leaves a Participant's and a Viewer's keys to looking and selecting", () => {
    const view = { ...edit, canEdit: false };
    expect(modelKeyAction(key('a', { metaKey: true }), view)).toEqual({ do: 'select-all' });
    expect(modelKeyAction(key('f'), view)).toEqual({ do: 'fit' });
    for (const k of ['h', 'Delete', 'ArrowLeft', 'w', 'd'])
      expect(modelKeyAction(key(k), view)).toBeNull();
    expect(modelKeyAction(key('g', { metaKey: true }), view)).toBeNull();
  });

  it('leaves Alt chords and other keys alone', () => {
    expect(modelKeyAction(key('h', { altKey: true }), edit)).toBeNull();
    expect(modelKeyAction(key('q'), edit)).toBeNull();
    expect(modelKeyAction(key('s', { metaKey: true }), edit)).toBeNull();
  });
});

describe('keysTakenElsewhere', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
  it('is true while a field has the caret or a menu or modal is open', () => {
    expect(keysTakenElsewhere()).toBe(false);
    document.body.innerHTML = '<input id="f" />';
    (document.getElementById('f') as HTMLInputElement).focus();
    expect(keysTakenElsewhere()).toBe(true);
    document.body.innerHTML = '<div role="menu"></div>';
    expect(keysTakenElsewhere()).toBe(true);
    document.body.innerHTML = '<div role="dialog" aria-modal="true"></div>';
    expect(keysTakenElsewhere()).toBe(true);
  });
  it('locks and unlocks with Cmd/Ctrl+Shift+L', () => {
    expect(modelKeyAction(key('L', { metaKey: true, shiftKey: true }), edit)).toEqual({
      do: 'lock',
    });
  });
});
