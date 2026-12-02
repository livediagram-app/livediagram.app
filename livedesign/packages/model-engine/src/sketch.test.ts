import { describe, expect, it } from 'vitest';
import { modelSketchSvg } from './sketch';

const rect = { x: 10, y: 20, width: 400, height: 300 };

describe('modelSketchSvg', () => {
  it('draws the plate and each solid, leaving holes and unlettered text out', () => {
    const svg = modelSketchSvg(
      {
        parts: [
          { id: 'a', shape: 'box', size: [40, 20, 10], at: [0, 0, 0], colour: '#f97316' },
          { id: 'b', shape: 'sphere', size: [10, 10, 10], at: [30, 0, 0], colour: '#3b82f6' },
          {
            id: 'h',
            shape: 'cylinder',
            size: [5, 5, 30],
            at: [0, 0, 0],
            colour: '#000000',
            hole: true,
          },
          {
            id: 't',
            shape: 'text',
            size: [30, 8, 3],
            at: [0, 0, 10],
            colour: '#111111',
            text: 'Hi',
          },
        ],
      },
      rect,
    );
    expect(svg).toContain('data-model-sketch');
    // The plate (clipped to the page) and the box's three faces.
    expect(svg.match(/<path /g)).toHaveLength(4);
    expect(svg).toContain('fill="#f97316"');
    expect(svg).toContain('<circle');
    expect(svg).not.toContain('#000000');
    expect(svg).not.toContain('#111111');
    expect(svg).toContain('<rect x="10" y="20" width="400" height="300"/>');
  });

  it('draws the empty plate for a model with no parts', () => {
    const svg = modelSketchSvg({ parts: [] }, rect, { dark: true });
    expect(svg.match(/<path /g)).toHaveLength(1);
    // The sheet in its surface's colour: the default Textured PEI, then a Cool Plate.
    expect(svg).toContain('#a8834e');
    expect(modelSketchSvg({ parts: [], surface: 'cool' }, rect)).toContain('#34363a');
  });
});
