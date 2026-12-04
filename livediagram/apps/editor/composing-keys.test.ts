import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkComposingKeys } from '@liveworkspace/style-guards/composing-keys';

// A key that confirms a word is the input method's (docs/specs/004-interface-design/design-principles.md): a text
// field's Enter and Escape stand aside while a Japanese or Chinese writer composes a word, through isComposingKey.
// The rule is every editor's (packages/style-guards/src/composing-keys.ts); this runs it over this editor's folders.
// A file allowed below acts on Enter or Escape somewhere that is not a text field.

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PACKAGES = '../../../packages';
const DIRS = [
  'app',
  'components',
  'hooks',
  'lib',
  'src',
  // The shared packages every editor renders (@liveworkspace/*) are held to the rule here too.
  ...readdirSync(new URL(PACKAGES, import.meta.url))
    .map((name) => `${PACKAGES}/${name}/src`)
    .filter((dir) => existsSync(new URL(dir, import.meta.url))),
];
const ALLOW = new Set([
  // The document's shortcut listener, which leaves a key typed into a field alone.
  'hooks/canvas/useEditorKeyboardShortcuts.ts',
  // Window listeners: the poll sheet's skip and the photo review's keys, both leaving a field's keys alone.
  'components/panels/PollPromptSheet.tsx',
  'components/chrome/PhotoReviewOverlay.tsx',
  // The search field's keys go through useShapeSearch; the Escape read here only skips a press, and the other is a
  // button's.
  'components/canvas/whiteboard/ShapesFlyout.tsx',
  // A date field, which no input method composes into.
  `${PACKAGES}/ui/src/DateInput.tsx`,
  // Document listeners, which check isComposing themselves or leave a field's keys alone.
  `${PACKAGES}/ui/src/voice-input/useVoiceInput.ts`,
  `${PACKAGES}/workbench/src/components/start/useStartEscape.ts`,
  `${PACKAGES}/workbench/src/components/palette/ToolbarStripPopover.tsx`,
]);

describe("a key that confirms a word is the input method's", () => {
  it('leaves Enter and Escape to a composing input method in every text field of the editor', () => {
    expect(checkComposingKeys({ root: ROOT, dirs: DIRS }, ALLOW)).toEqual([]);
  });
});
