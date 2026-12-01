import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkComposingKeys } from '@liveworkspace/style-guards/composing-keys';

// A key that confirms a word is the input method's (docs/specs/004-interface-design/design-principles.md): a text
// field's Enter and Escape stand aside while a Japanese or Chinese writer composes a word, through isComposingKey.
// The rule is every editor's (packages/style-guards/src/composing-keys.ts); this runs it over this editor's folders.
// A file allowed below acts on Enter or Escape somewhere that is not a text field.

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const DIRS = ['app', 'components', 'hooks', 'lib', 'src'];
const ALLOW = new Set([
  // The document's shortcut listener, which leaves a key typed into a field alone.
  'hooks/canvas/useEditorKeyboardShortcuts.ts',
  // The start card's Escape, on the card itself.
  'components/photo/StartPhotoCard.tsx',
]);

describe("a key that confirms a word is the input method's", () => {
  it('leaves Enter and Escape to a composing input method in every text field of the editor', () => {
    expect(checkComposingKeys({ root: ROOT, dirs: DIRS }, ALLOW)).toEqual([]);
  });
});
