import { Fragment, isValidElement, type ReactNode } from 'react';

// A template preview (plain SVG drawn by function components) as markup, without react-dom/server: a route handler
// and an Open Graph image run as React Server Components, where react-dom/server refuses to load, yet a template's
// picture has to be written out as a file of its own (/templates/<kind>/preview.svg) and drawn on its social card.
// It walks the element tree, calls each function component, and writes each element and attribute as React's own
// static markup would. Only what previews use: no hooks, no context, no client components. Each product's template
// pages test holds it to react-dom/server's output for every one of its previews (describeTemplatePages), so a
// preview it would get wrong fails a test rather than ship a broken picture.

// SVG attributes whose names keep their capitals; every other camelCase prop is written in kebab case
// (strokeWidth is stroke-width), as React writes it.
const CAMEL = new Set([
  'viewBox',
  'preserveAspectRatio',
  'gradientUnits',
  'gradientTransform',
  'patternUnits',
  'patternContentUnits',
  'patternTransform',
  'pathLength',
  'stdDeviation',
  'markerWidth',
  'markerHeight',
  'markerUnits',
  'refX',
  'refY',
  'textLength',
  'lengthAdjust',
  'spreadMethod',
  'maskUnits',
  'maskContentUnits',
  'clipPathUnits',
  'filterUnits',
  'primitiveUnits',
  'baseFrequency',
  'numOctaves',
  'startOffset',
  'tableValues',
  'kernelMatrix',
  'diffuseConstant',
  'specularConstant',
  'specularExponent',
  'surfaceScale',
  'stitchTiles',
  'xChannelSelector',
  'yChannelSelector',
  'attributeName',
  'repeatCount',
  'keyTimes',
  'keySplines',
  'calcMode',
]);

// Props React writes under another name, or not at all.
const RENAMED: Readonly<Record<string, string>> = {
  className: 'class',
  htmlFor: 'for',
  xlinkHref: 'xlink:href',
  xmlnsXlink: 'xmlns:xlink',
  xmlSpace: 'xml:space',
};
const SKIPPED = new Set(['children', 'key', 'ref', 'dangerouslySetInnerHTML']);

// CSS properties React leaves unitless; every other number in a style gets px.
const UNITLESS = new Set([
  'opacity',
  'fillOpacity',
  'strokeOpacity',
  'stopOpacity',
  'floodOpacity',
  'strokeMiterlimit',
  'strokeDashoffset',
  'strokeWidth',
  'zIndex',
  'fontWeight',
  'lineHeight',
  'flex',
  'flexGrow',
  'flexShrink',
  'order',
  'scale',
]);

const escape = (text: string): string =>
  text.replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#x27;',
  );

const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function attrName(prop: string): string {
  const renamed = RENAMED[prop];
  if (renamed) return renamed;
  if (prop.startsWith('aria-') || prop.startsWith('data-') || CAMEL.has(prop)) return prop;
  return kebab(prop);
}

function styleText(style: Readonly<Record<string, unknown>>): string {
  return Object.entries(style)
    .filter(([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'boolean')
    .map(([k, v]) => {
      const name = k.startsWith('--') ? k : kebab(k);
      const value =
        typeof v === 'number' && v !== 0 && !UNITLESS.has(k) && !k.startsWith('--')
          ? `${v}px`
          : String(v);
      return `${name}:${value}`;
    })
    .join(';');
}

function attrs(props: Readonly<Record<string, unknown>>): string {
  let out = '';
  for (const [prop, value] of Object.entries(props)) {
    if (SKIPPED.has(prop) || value === null || value === undefined) continue;
    if (typeof value === 'function' || typeof value === 'symbol') continue;
    if (prop === 'style') {
      const text = styleText(value as Record<string, unknown>);
      if (text) out += ` style="${escape(text)}"`;
      continue;
    }
    const name = attrName(prop);
    // React writes a false boolean only on aria-* and data-* attributes, as "false"; true is "true".
    if (typeof value === 'boolean' && !value && !/^(aria|data)-/.test(name)) continue;
    // What is left is a string, a number or a boolean: an SVG attribute takes nothing else.
    out += ` ${name}="${escape(`${value as string | number | boolean}`)}"`;
  }
  return out;
}

/** A tree of SVG elements as React's static markup, function components called. */
export function svgMarkup(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string') return escape(node);
  if (typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (Array.isArray(node)) return node.map(svgMarkup).join('');
  if (!isValidElement(node)) throw new Error('svgMarkup draws elements, text and arrays only');
  const props = (node.props ?? {}) as Record<string, unknown> & { children?: ReactNode };
  if (node.type === Fragment) return svgMarkup(props.children);
  if (typeof node.type === 'function') {
    const render = node.type as (p: unknown) => ReactNode;
    return svgMarkup(render(props));
  }
  if (typeof node.type !== 'string') throw new Error('svgMarkup draws plain elements only');
  const tag = node.type;
  const inner = svgMarkup(props.children);
  return inner ? `<${tag}${attrs(props)}>${inner}</${tag}>` : `<${tag}${attrs(props)}></${tag}>`;
}
