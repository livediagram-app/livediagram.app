import type { EmbeddedWork } from '@liveworkspace/licences/tables';
import type { TextRef } from '@liveworkspace/licences/texts';

// The works this product's bundlers cannot see into (docs/specs/002-project-scope/third-party-licences.md
// "What counts as shipped"). Every emitted binary asset must match at least one entry.

const text = (file: string): TextRef[] => [{ label: 'LICENSE', file }];

export const EMBEDDED_WORKS: readonly EmbeddedWork[] = [
  // The MCP's SVG renderer: resvg 0.34 and its rasteriser, compiled by resvg-js 2.6.2.
  {
    id: 'resvg',
    name: 'resvg',
    version: '0.34.0',
    licence: 'MPL-2.0',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/resvg',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: text('resvg-js-2.6.2-LICENSE.txt'),
  },
  {
    id: 'tiny-skia',
    name: 'tiny-skia',
    version: '0.10.0',
    licence: 'BSD-3-Clause',
    carrier: '@resvg/resvg-wasm (WebAssembly)',
    homepage: 'https://github.com/linebender/tiny-skia',
    trigger: { assets: /(^|-)index_bg\.wasm$/ },
    texts: text('tiny-skia-0.10.0-LICENSE.txt'),
  },
  // The photo editor's WebP codec: libwebp at the commit @jsquash/webp 1.5.0's Makefile builds,
  // compiled to WebAssembly; the package ships libwebp's licence beside it.
  {
    id: 'libwebp',
    name: 'libwebp',
    version: 'd2e245ea',
    licence: 'BSD-3-Clause',
    carrier: '@jsquash/webp (WebAssembly)',
    homepage: 'https://github.com/webmproject/libwebp',
    trigger: { assets: /(^|[-/])webp_(enc|dec)(_simd)?\.[\w.-]*wasm$/ },
    texts: [{ label: 'LICENSE', package: '@jsquash/webp', path: 'codec/LICENSE.codec.md' }],
  },
  // The 3D model engine's solid modelling (packages/model-engine): manifold, compiled to WebAssembly by manifold-3d
  // 3.5.5 with the Clipper2 polygon library inside it (the package ships manifold's licence; Clipper2's text is its
  // 1.5.2 tag's, the same Boost licence in every release).
  {
    id: 'manifold',
    name: 'Manifold',
    version: '3.5.5',
    licence: 'Apache-2.0',
    carrier: 'manifold-3d (WebAssembly)',
    homepage: 'https://github.com/elalish/manifold',
    trigger: { assets: /(^|[-/])manifold\.[\w.-]*wasm$/ },
    texts: [{ label: 'LICENSE', package: 'manifold-3d', path: 'LICENSE' }],
  },
  {
    id: 'clipper2',
    name: 'Clipper2',
    version: '1.5.2',
    licence: 'BSL-1.0',
    carrier: 'manifold-3d (WebAssembly)',
    homepage: 'https://github.com/AngusJohnson/Clipper2',
    trigger: { assets: /(^|[-/])manifold\.[\w.-]*wasm$/ },
    texts: text('clipper2-1.5.2-LICENSE.txt'),
  },
  // The typeface the MCP server and the CLI render PNG previews with (packages/render-png/fonts).
  {
    id: 'inter',
    name: 'Inter',
    version: '3.19',
    licence: 'OFL-1.1',
    carrier: 'the MCP server and the CLI (font)',
    homepage: 'https://github.com/rsms/inter',
    trigger: { assets: /(^|-)Inter-(Regular\.ttf|Bold\.otf)$/ },
    texts: text('inter-3.19-LICENSE.txt'),
  },
  // Icon geometry vendored into the monorepo's own source (packages/icons, shared by every product).
  {
    id: 'lucide',
    name: 'Lucide',
    version: '1.52.0',
    licence: 'ISC AND MIT',
    carrier: 'liveworkspace source (icons)',
    homepage: 'https://lucide.dev',
    trigger: { sources: ['../packages/icons/src/lucide/'] },
    texts: text('lucide-1.52.0-LICENSE.txt'),
  },
  {
    id: 'feather',
    name: 'Feather',
    version: '4.29.2',
    licence: 'MIT',
    carrier: 'liveworkspace source (icons)',
    homepage: 'https://feathericons.com',
    trigger: {
      sources: [
        '../packages/icons/src/icon-catalog-1.ts',
        '../packages/icons/src/icon-catalog-2.ts',
        '../packages/icons/src/icon-catalog-3.ts',
      ],
    },
    texts: text('feather-4.29.2-LICENSE.txt'),
  },
];
