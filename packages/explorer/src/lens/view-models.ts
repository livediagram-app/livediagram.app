// What the chips, the pills and the live region show and announce (explorer-filters.md "The field",
// "Accessibility"). The copy lives here, once.

import type { Words } from '../words';
import { DIMENSION_LABELS, LENS_MAX_INPUT_LENGTH, type LensDimension } from './dimensions';
import { valueLabel, valueOptions } from './labels';
import { availableDimensions } from './suggest';
import type { LensContext, LensIssue, ParsedLens } from './types';
import { quoted } from '../quoted';

const ANY = 'Any';

export type LensChipOption = { value: string | null; label: string; selected: boolean };

/** One chip. A `multiple` chip lists its values after "Any", each toggled on its own; Made by AI, a dimension of
 *  one value, is a `toggle`. */
export type LensChip = {
  dimension: LensDimension;
  label: string;
  control: 'multiple' | 'toggle';
  values: readonly string[];
  valueLabels: readonly string[];
  name: string;
  options: LensChipOption[];
};

function valueLabels(
  dimension: LensDimension,
  values: readonly string[],
  context: LensContext,
): string[] {
  return values.map((value) => valueLabel(dimension, value, context));
}

/** "Template: Retrospective, Kanban"; Made by AI names itself. */
function tokenLabel(
  dimension: LensDimension,
  values: readonly string[],
  context: LensContext,
): string {
  if (dimension === 'made-by') return DIMENSION_LABELS['made-by'];
  return `${DIMENSION_LABELS[dimension]}: ${valueLabels(dimension, values, context).join(', ')}`;
}

function lensChip(dimension: LensDimension, parsed: ParsedLens, context: LensContext): LensChip {
  const values: readonly string[] = parsed.lens.filters[dimension];
  const label = DIMENSION_LABELS[dimension];
  const toggle = dimension === 'made-by';
  const unsetName = toggle ? label : `${label}, any`;
  return {
    dimension,
    label,
    control: toggle ? 'toggle' : 'multiple',
    values,
    valueLabels: valueLabels(dimension, values, context),
    name: values.length === 0 ? unsetName : tokenLabel(dimension, values, context),
    options: [
      { value: null, label: ANY, selected: values.length === 0 },
      ...valueOptions(dimension, context).map((option) => ({
        ...option,
        selected: values.includes(option.value),
      })),
    ],
  };
}

/** The chips of the current view, each lit by every value its dimension's applied tokens hold. */
export function lensChips(parsed: ParsedLens, context: LensContext): LensChip[] {
  return availableDimensions(context).map((dimension) => lensChip(dimension, parsed, context));
}

function withArticle(noun: string): string {
  return `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
}

/** The sentence that explains an issue to the reader. */
export function issueMessage(issue: LensIssue, _words: Words): string {
  switch (issue.reason) {
    case 'unknown_dimension':
      return `${quoted(issue.raw)} isn’t a filter, so it’s searched as text.`;
    case 'too_long':
      return `The search is cut to ${LENS_MAX_INPUT_LENGTH} characters.`;
    case 'missing_value':
      return `${quoted(issue.raw)} needs a value, so it’s searched as text.`;
    case 'unknown_value':
      return `${quoted(String(issue.value))} isn’t ${withArticle(DIMENSION_LABELS[issue.dimension])} option, so it’s searched as text.`;
    case 'unknown_team':
      return 'That team isn’t one of yours, so it’s searched as text.';
    case 'space_not_here':
      return 'The breadcrumb sets the space here, so Space filters don’t apply.';
  }
}

/** What the live region says once typing settles: the count the index sent, "or more" while pages remain. */
export function announceResults(shown: number, more: boolean, words: Words): string {
  if (shown === 0) return `No ${words.lowerMany} match`;
  const noun = shown === 1 && !more ? words.lowerOne : words.lowerMany;
  return more ? `${shown} or more ${noun}` : `${shown} ${noun}`;
}
