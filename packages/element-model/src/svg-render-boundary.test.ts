import { describe, expect, it } from 'vitest';
import { LABEL_FONT_PX } from '@liveworkspace/model-core/label-font';
import { svgBoundary } from './svg-render-boundary';
import type { BoxedElement } from './element';

// The export sets a boundary's title as the canvas face does (BoundaryFace): at the label's own size, bold unless it
// was set regular. It drew every title at a fixed bold 14 px, so an `md` heading the canvas showed large came out small.
const boundary = (extra: Record<string, unknown> = {}) =>
  ({
    id: 'b',
    type: 'shape',
    shape: 'boundary',
    x: 0,
    y: 0,
    width: 600,
    height: 300,
    label: 'Public subnets (2 AZs)',
    ...extra,
  }) as BoxedElement & { type: 'shape' };

const draw = (el: ReturnType<typeof boundary>) =>
  svgBoundary(el, { stroke: '#1e40af', labelColor: '#0f172a', label: String(el.label) });
const fontSize = (svg: string) => Number(/font-size="([\d.]+)"/.exec(svg)?.[1]);
const tabWidth = (svg: string) => Number(/<rect [^>]*width="([\d.]+)"[^>]*rx="6"/.exec(svg)?.[1]);

describe('a boundary title in the export', () => {
  it('is set at the label size the canvas uses', () => {
    expect(fontSize(draw(boundary({ textSize: 'sm' })))).toBe(LABEL_FONT_PX.sm);
    expect(fontSize(draw(boundary({ textSize: 'md' })))).toBe(LABEL_FONT_PX.md);
    expect(fontSize(draw(boundary({ textSize: 'lg' })))).toBe(LABEL_FONT_PX.lg);
  });

  it('sizes its tab to the title at that size', () => {
    expect(tabWidth(draw(boundary({ textSize: 'md' })))).toBeGreaterThan(
      tabWidth(draw(boundary({ textSize: 'sm' }))),
    );
  });

  it('is bold unless the label was set regular', () => {
    expect(draw(boundary())).toMatch(/font-weight="600"/);
    expect(draw(boundary({ textBold: false }))).not.toMatch(/font-weight="600"/);
  });
});
