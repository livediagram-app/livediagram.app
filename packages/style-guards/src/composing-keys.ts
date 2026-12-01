import { guardedSources, type SourceGuardOptions } from './source-files';

// A key that confirms a word is the input method's (each product's docs/specs/004-interface-design/
// design-principles.md): a Japanese or Chinese writer presses Enter to pick a word and Escape to drop one, so a
// text field's own Enter (commit, submit, pick) and Escape (cancel, clear) stand aside while it composes, through
// isComposingKey (@liveworkspace/ui). This flags a source that renders a text field and acts on Enter or Escape
// without consulting it. It is a scan of the whole file, not a parser: a file whose Enter or Escape belongs to
// something that is not a text field (a document listener, a button) goes in the caller's allowlist.

const TEXT_FIELD =
  /<input\b|<textarea\b|<TextInput\b|<Textarea\b|<SearchInput\b|contentEditable|HTMLInputElement|HTMLTextAreaElement/;
const ENTER_OR_ESCAPE = /key [!=]== '(?:Enter|Escape)'|case '(?:Enter|Escape)'/;
const GUARD = /\bisComposingKey\(/;

/** Whether a source acts on a text field's Enter or Escape without asking whether an input method holds it. */
export function ignoresComposingKeys(source: string): boolean {
  return TEXT_FIELD.test(source) && ENTER_OR_ESCAPE.test(source) && !GUARD.test(source);
}

/** Every such file under the guard's dirs, by its path from `root`, leaving out those in `allow`. */
export function checkComposingKeys(
  options: SourceGuardOptions,
  allow: ReadonlySet<string> = new Set(),
): string[] {
  const offenders: string[] = [];
  for (const { rel, text } of guardedSources(options))
    if (!allow.has(rel) && ignoresComposingKeys(text)) offenders.push(rel);
  return offenders.sort();
}
