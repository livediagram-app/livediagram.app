// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { controlThatAsked, focusMovedSince } from './article-late-focus';

// docs/specs/007-editor/article-pages.md "A new article's caret": a late caret never takes focus the person has
// moved since the article was asked for.
afterEach(() => document.body.replaceChildren());

const focusable = (tag: string, parent: Element = document.body) => {
  const el = document.createElement(tag);
  el.tabIndex = 0;
  parent.append(el);
  return el;
};

describe('controlThatAsked', () => {
  it('is what has focus, or nothing in particular (the body)', () => {
    expect(controlThatAsked()).toBe(document.body);
    const button = focusable('button');
    button.focus();
    expect(controlThatAsked()).toBe(button);
  });

  it("is a menu's trigger, not its item, when the article was asked for from a menu", () => {
    const trigger = focusable('button');
    trigger.setAttribute('aria-controls', 'add-menu');
    const menu = document.createElement('div');
    menu.id = 'add-menu';
    menu.setAttribute('role', 'menu');
    const item = focusable('button', menu);
    document.body.append(menu);
    item.focus();
    const from = controlThatAsked();
    expect(from).toBe(trigger);
    // The menu closes and hands focus back to its trigger: the writing may still take the caret.
    menu.remove();
    trigger.focus();
    expect(focusMovedSince(from)).toBe(false);
  });

  it('is the item itself when its menu names no trigger', () => {
    const menu = document.createElement('div');
    menu.id = 'lone-menu';
    menu.setAttribute('role', 'menu');
    const item = focusable('button', menu);
    document.body.append(menu);
    item.focus();
    expect(controlThatAsked()).toBe(item);
  });
});

describe('focusMovedSince', () => {
  it('is false while focus is on nothing, or still on what had it when the caret was asked for', () => {
    expect(focusMovedSince(null)).toBe(false);
    const made = focusable('button');
    made.focus();
    expect(focusMovedSince(made)).toBe(false);
  });

  it('is false on the canvas surface the editor opens on, and in the writing', () => {
    const canvas = focusable('main');
    canvas.setAttribute('data-canvas-a11y-root', '');
    canvas.focus();
    expect(focusMovedSince(null)).toBe(false);
    const writing = focusable('div', canvas);
    writing.className = 'ProseMirror';
    writing.focus();
    expect(focusMovedSince(null)).toBe(false);
  });

  it('is true once the person has moved focus to a control of their own, like a menu button', () => {
    const made = focusable('button');
    const menu = focusable('button');
    made.focus();
    menu.focus();
    expect(focusMovedSince(made)).toBe(true);
    expect(focusMovedSince(null)).toBe(true);
  });

  it('is true for a control in a panel the canvas holds (the Toolbar strip floats inside it)', () => {
    const canvas = focusable('main');
    canvas.setAttribute('data-canvas-a11y-root', '');
    const menu = focusable('button', canvas);
    menu.focus();
    expect(focusMovedSince(null)).toBe(true);
  });
});
