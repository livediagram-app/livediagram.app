import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { svgMarkup } from './svg-markup';

function Dot({ at }: { at: number }) {
  return <circle cx={at} cy={at} r={2} className="pv-new" />;
}

const SAMPLE = (
  <svg width="70" height="44" viewBox="0 0 80 50" aria-hidden focusable="false">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0" stopColor="#fff" stopOpacity={0.5} />
      </linearGradient>
    </defs>
    <>
      <rect width={10} height={10} strokeWidth={0.5} strokeDasharray="1 1" fill="url(#g)" />
      {[1, 2].map((n) => (
        <Dot key={n} at={n} />
      ))}
      {false}
      {null}
    </>
    <g
      style={
        {
          opacity: 0.4,
          transformOrigin: 'center',
          strokeWidth: 2,
          marginLeft: 3,
          '--i': 1,
        } as object
      }
    >
      <text x={4} y={8} fontSize={6} textAnchor="middle" xmlSpace="preserve">
        A &amp; &lt;B&gt; &quot;C&quot; &#39;d&#39; {3}
      </text>
      <use xlinkHref="#g" data-on={false} aria-busy={false} />
    </g>
  </svg>
);

describe('svgMarkup', () => {
  it('writes a preview exactly as react-dom/server does', () => {
    expect(svgMarkup(SAMPLE)).toBe(renderToStaticMarkup(SAMPLE));
  });

  it('draws nothing for empty nodes, and numbers as text', () => {
    expect(svgMarkup(null)).toBe('');
    expect(svgMarkup(true)).toBe('');
    expect(svgMarkup(7)).toBe('7');
  });

  it('refuses what is not a plain SVG tree', () => {
    expect(() => svgMarkup({} as never)).toThrow();
  });
});
