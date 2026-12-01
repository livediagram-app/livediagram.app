// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  handsHistoryChordsOn,
  isEnterActivatedTarget,
  isTextEntryTarget,
  isTypingTarget,
  passesSearchChords,
} from './typing-target';

const input = (type?: string) => {
  const el = document.createElement('input');
  if (type) el.setAttribute('type', type);
  return el;
};
const TEXT_TYPES = [
  undefined,
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'time',
  'bogus',
];
const CONTROL_TYPES = [
  'checkbox',
  'radio',
  'range',
  'color',
  'file',
  'button',
  'submit',
  'reset',
  'hidden',
];

describe('isTypingTarget', () => {
  it('counts fields, textareas, selects and contentEditable', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('textarea'))).toBe(true);
    expect(isTypingTarget(document.createElement('select'))).toBe(true);
    const label = document.createElement('div');
    Object.defineProperty(label, 'isContentEditable', { value: true });
    expect(isTypingTarget(label)).toBe(true);
  });

  it('leaves out plain elements, nothing, and a select when asked', () => {
    expect(isTypingTarget(document.createElement('button'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(document.createElement('select'), { select: false })).toBe(false);
  });
});

describe('isTextEntryTarget', () => {
  it('counts every text-like input, textareas and contentEditable', () => {
    for (const type of TEXT_TYPES) expect(isTextEntryTarget(input(type))).toBe(true);
    expect(isTextEntryTarget(document.createElement('textarea'))).toBe(true);
    const label = document.createElement('div');
    Object.defineProperty(label, 'isContentEditable', { value: true });
    expect(isTextEntryTarget(label)).toBe(true);
  });

  it('leaves out controls that type no text, selects, buttons and nothing', () => {
    for (const type of CONTROL_TYPES) expect(isTextEntryTarget(input(type))).toBe(false);
    expect(isTextEntryTarget(document.createElement('select'))).toBe(false);
    expect(isTextEntryTarget(document.createElement('button'))).toBe(false);
    expect(isTextEntryTarget(null)).toBe(false);
  });
});

describe('handsHistoryChordsOn', () => {
  it('passes undo and redo on from a checkbox, radio, slider, colour well or select', () => {
    for (const type of CONTROL_TYPES) expect(handsHistoryChordsOn(input(type))).toBe(true);
    expect(handsHistoryChordsOn(document.createElement('select'))).toBe(true);
  });

  it('passes them on from an empty start search, not one holding text', () => {
    const box = input();
    box.setAttribute('data-editor-history', '');
    expect(handsHistoryChordsOn(box)).toBe(true);
    box.value = 'road';
    expect(handsHistoryChordsOn(box)).toBe(false);
  });

  it('keeps them with any field that types text', () => {
    for (const type of TEXT_TYPES) expect(handsHistoryChordsOn(input(type))).toBe(false);
    expect(handsHistoryChordsOn(document.createElement('textarea'))).toBe(false);
    const label = document.createElement('div');
    Object.defineProperty(label, 'isContentEditable', { value: true });
    expect(handsHistoryChordsOn(label)).toBe(false);
  });
});

describe('isEnterActivatedTarget', () => {
  it('counts buttons, links, widget roles and what sits in a menu, popover or the tour card', () => {
    const link = document.createElement('a');
    link.href = '#x';
    const tab = document.createElement('div');
    tab.setAttribute('role', 'tab');
    const menu = document.createElement('div');
    menu.setAttribute('data-menu-surface', '');
    const inMenu = document.createElement('span');
    menu.append(inMenu);
    for (const el of [document.createElement('button'), link, tab, inMenu])
      expect(isEnterActivatedTarget(el)).toBe(true);
  });

  it('leaves the canvas, plain text and non-elements alone', () => {
    expect(isEnterActivatedTarget(document.createElement('div'))).toBe(false);
    expect(isEnterActivatedTarget(document.createElement('a'))).toBe(false);
    expect(isEnterActivatedTarget(window)).toBe(false);
    expect(isEnterActivatedTarget(null)).toBe(false);
  });
});

describe('passesSearchChords', () => {
  const startSearch = (value: string) => {
    const box = document.createElement('input');
    box.setAttribute('data-editor-history', '');
    box.value = value;
    return box;
  };

  it('hands Cmd+K and Cmd+. on from a start search, empty or not', () => {
    for (const key of ['k', 'K', '.']) {
      expect(passesSearchChords({ key }, startSearch(''))).toBe(true);
      expect(passesSearchChords({ key }, startSearch('road'))).toBe(true);
    }
  });

  it('keeps other chords, and any other field, to the field', () => {
    expect(passesSearchChords({ key: 'z' }, startSearch(''))).toBe(false);
    expect(passesSearchChords({ key: 'k' }, document.createElement('input'))).toBe(false);
    expect(passesSearchChords({ key: 'k' }, document.createElement('textarea'))).toBe(false);
    expect(passesSearchChords({ key: 'k' }, null)).toBe(false);
  });
});
