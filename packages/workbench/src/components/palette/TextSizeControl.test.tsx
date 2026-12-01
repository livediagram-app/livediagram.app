// @vitest-environment jsdom

// The one Text Size control (each product's fonts spec, "Text size"): a 6 to 48 px
// slider that previews as it moves and commits once when let go, and a Scale icon toggle.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { arrowLabelFontSize } from '@liveworkspace/model-core/arrow-label';
import type { TextSize } from '@liveworkspace/model-core/basics';
import { LABEL_FONT_PX, NOTE_FONT_PX } from '@liveworkspace/model-core/label-font';
import { CELL_FONT_PX } from '@liveworkspace/model-core/table-cell-font';
import {
  clampToRange,
  presetPxFor,
  TEXT_SIZE_TICKS,
  TextSizeControl,
  textSizeReadout,
  textSizeThumbPx,
  textSizeTicks,
} from './TextSizeControl';

afterEach(() => cleanup());

const labelPx = presetPxFor('shape');

function renderControl(current: TextSize | null, opts: { withScale?: boolean } = {}) {
  const onSet = vi.fn();
  const onPreview = vi.fn();
  const onPreviewEnd = vi.fn();
  render(
    <TextSizeControl
      current={current}
      onSet={onSet}
      onPreview={onPreview}
      onPreviewEnd={onPreviewEnd}
      withScale={opts.withScale}
    />,
  );
  return {
    onSet,
    onPreview,
    onPreviewEnd,
    slider: screen.getByRole('slider', { name: 'Text Size' }),
  };
}

describe('textSizeThumbPx / textSizeReadout', () => {
  it('puts a px at itself and reads it out', () => {
    expect(textSizeThumbPx(18, labelPx)).toBe(18);
    expect(textSizeReadout(18, labelPx)).toBe('18px');
  });

  it('puts a preset at the px it draws at, clamped to the range, and reads the true px', () => {
    expect(textSizeThumbPx('sm', labelPx)).toBe(LABEL_FONT_PX.sm);
    expect(textSizeThumbPx('lg', labelPx)).toBe(LABEL_FONT_PX.lg);
    expect(textSizeThumbPx(60, labelPx)).toBe(48);
    expect(textSizeReadout('lg', labelPx)).toBe(`${LABEL_FONT_PX.lg}px`);
  });

  it('sits Scale and Mixed at Medium and says which they are', () => {
    expect(textSizeThumbPx('scale', labelPx)).toBe(LABEL_FONT_PX.md);
    expect(textSizeThumbPx(null, labelPx)).toBe(LABEL_FONT_PX.md);
    expect(textSizeReadout('scale', labelPx)).toBe('Scale');
    expect(textSizeReadout(null, labelPx)).toBe('Mixed');
  });
});

describe('presetPxFor', () => {
  it('reads each surface on its own scale', () => {
    expect(presetPxFor('sticky')('md')).toBe(NOTE_FONT_PX.md);
    expect(presetPxFor('arrow')('lg')).toBe(arrowLabelFontSize('lg'));
    expect(presetPxFor('table')('sm')).toBe(CELL_FONT_PX.sm);
    expect(presetPxFor('text')('md')).toBe(LABEL_FONT_PX.md);
  });
});

describe('TextSizeControl', () => {
  it('runs 6 to 48 in whole px with labelled breakpoints', () => {
    const { slider } = renderControl('md');
    expect(slider.getAttribute('min')).toBe('6');
    expect(slider.getAttribute('max')).toBe('48');
    expect(slider.getAttribute('step')).toBe('1');
    expect(TEXT_SIZE_TICKS).toEqual([6, 12, 24, 36, 48]);
    for (const t of TEXT_SIZE_TICKS) expect(screen.getByText(String(t))).toBeTruthy();
  });

  it('previews while it moves and commits once, as a px, when let go', () => {
    const { onSet, onPreview, slider } = renderControl('md');
    fireEvent.change(slider, { target: { value: '9' } });
    fireEvent.change(slider, { target: { value: '10' } });
    expect(onPreview).toHaveBeenLastCalledWith(10);
    expect(screen.getByText('10px')).toBeTruthy();
    expect(onSet).not.toHaveBeenCalled();
    fireEvent.pointerUp(slider);
    expect(onSet).toHaveBeenCalledTimes(1);
    expect(onSet).toHaveBeenCalledWith(10);
  });

  it('closes the preview without a change when let go where it began', () => {
    const { onSet, onPreviewEnd, slider } = renderControl(14);
    fireEvent.change(slider, { target: { value: '20' } });
    fireEvent.change(slider, { target: { value: '14' } });
    fireEvent.keyUp(slider);
    expect(onSet).not.toHaveBeenCalled();
    expect(onPreviewEnd).toHaveBeenCalled();
  });

  it('sets Scale from its icon toggle, pressed while the size is Scale', () => {
    const { onSet } = renderControl('scale');
    const scale = screen.getByRole('button', { name: 'Scale' });
    expect(scale.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Scale', { selector: 'span' })).toBeTruthy();
    fireEvent.click(scale);
    expect(onSet).toHaveBeenCalledWith('scale');
  });

  it('offers no Scale where there is nothing to fit text to', () => {
    renderControl('md', { withScale: false });
    expect(screen.queryByRole('button', { name: 'Scale' })).toBeNull();
  });

  it('reads Mixed for a selection whose sizes differ', () => {
    renderControl(null);
    expect(screen.getByText('Mixed')).toBeTruthy();
  });
});

// livedocuments' fonts spec, "In livedocuments": its text and shapes run 24 to 72.
describe("a product's own range", () => {
  const doc = { min: 24, max: 72 };

  it('breaks a range at its ends and every 12 px between', () => {
    expect(textSizeTicks({ min: 6, max: 48 })).toEqual(TEXT_SIZE_TICKS);
    expect(textSizeTicks(doc)).toEqual([24, 36, 48, 60, 72]);
  });

  it('runs 24 to 72 with its own breakpoints', () => {
    render(<TextSizeControl current={30} onSet={vi.fn()} range={doc} />);
    const slider = screen.getByRole('slider', { name: 'Text Size' });
    expect(slider.getAttribute('min')).toBe('24');
    expect(slider.getAttribute('max')).toBe('72');
    for (const t of textSizeTicks(doc)) expect(screen.getByText(String(t))).toBeTruthy();
  });

  it('clamps only the thumb: a smaller stored size still reads its own px', () => {
    expect(textSizeThumbPx(14, labelPx, doc)).toBe(24);
    expect(textSizeThumbPx('sm', labelPx, doc)).toBe(24);
    expect(textSizeThumbPx(90, labelPx, doc)).toBe(72);
    expect(textSizeReadout(14, labelPx)).toBe('14px');
  });

  it('commits a whole px in its range', () => {
    const onSet = vi.fn();
    render(<TextSizeControl current={30} onSet={onSet} range={doc} />);
    const slider = screen.getByRole('slider', { name: 'Text Size' });
    fireEvent.change(slider, { target: { value: '64' } });
    fireEvent.pointerUp(slider);
    expect(onSet).toHaveBeenCalledWith(64);
    expect(clampToRange(80, doc)).toBe(72);
    expect(clampToRange(Number.NaN, doc)).toBe(24);
  });
});
