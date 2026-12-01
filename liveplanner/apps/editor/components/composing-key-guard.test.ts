import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// A key that confirms a word is the input method's (docs/specs/004-interface-design/design-principles.md): a
// Japanese or Chinese writer's Enter picks a word and their Escape drops one, so a text field's own Enter (save,
// add, pick) and Escape (cancel) stand aside while it composes. A file that draws a text field and reads Enter or
// Escape asks isComposingKey (@liveworkspace/ui) first. Only these files may skip it, each for its reason.
const ALLOWED = new Map([
  // Its Enter and Escape are the list's (a listbox, focused), never a text field's.
  ['plan/PersonPicker.tsx', 'listbox keys only'],
  // Its only field is a date input, which no input method composes into.
  ['plan/dashboard/DashboardKeyDateCard.tsx', 'date input only'],
]);

const root = fileURLToPath(new URL('.', import.meta.url));
const TEXT_FIELD = /<input|<textarea|<TextInput|contentEditable/;
const ENTER_OR_ESCAPE = /key (?:===|!==) '(?:Enter|Escape)'/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !name.includes('.test.') ? [path] : [];
  });
}

describe('text fields and a composing input method', () => {
  it('leave Enter and Escape to the input method in every text field that reads them', () => {
    const offenders = sources(root)
      .filter((p) => {
        const src = readFileSync(p, 'utf8');
        return TEXT_FIELD.test(src) && ENTER_OR_ESCAPE.test(src) && !src.includes('isComposingKey');
      })
      .map((p) => relative(root, p))
      .filter((p) => !ALLOWED.has(p));
    expect(offenders).toEqual([]);
  });

  it('allows only files that are still there', () => {
    expect([...ALLOWED.keys()].filter((p) => !existsSync(join(root, p)))).toEqual([]);
  });
});
