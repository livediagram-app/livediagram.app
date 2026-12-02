// @vitest-environment jsdom

// The shared display labels (docs/specs/008-canvas/canvas-and-palette.md "Labels wrap at spaces").

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createLabelViews } from './element-label-views';

afterEach(cleanup);

const { FixedSizeLabel, MultilineLabel } = createLabelViews({
  labelTextStyleCss: () => ({}),
  renderUnits: () => [],
});

// Run b10: a diamond's "Assign severity (SEV1-4)" broke as "(SEV1-" / "4)".
const LABEL = 'Assign severity (SEV1-4)';
const JOINED = 'Assign severity (SEV1-⁠4)';

describe('label views keep a short hyphenated token on one line', () => {
  it('draws a fixed-size label with a word joiner after the hyphen, the label passed in unchanged', () => {
    const props = {
      text: LABEL,
      px: 14,
      alignX: 'center' as const,
      alignY: 'middle' as const,
      padding: 6,
    };
    const { container } = render(<FixedSizeLabel {...props} />);
    expect(container.textContent).toBe(JOINED);
    expect(props.text).toBe(LABEL);
  });

  it('draws a multi-line label the same way', () => {
    const props = {
      text: LABEL,
      placeholder: '',
      textSize: 'sm' as const,
      alignX: 'left' as const,
      alignY: 'top' as const,
      padding: 6,
    };
    const { container } = render(<MultilineLabel {...props} />);
    expect(container.textContent).toBe(JOINED);
    expect(props.text).toBe(LABEL);
  });
});
