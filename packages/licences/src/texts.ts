import { fileURLToPath } from 'node:url';

// A licence text a work publishes: a committed file in the shared pool (this package's texts/,
// one copy for every product),
// or a file inside a package the same bundle ships.
export type TextRef =
  { label: string; file: string } | { label: string; package: string; path: string };

export type TextSource = { file: string; sources: string[]; sha256: string };

export const TEXTS_DIR = fileURLToPath(new URL('../texts/', import.meta.url));

// Every committed text, where it came from (pinned to the tag or commit the
// shipped build used) and its checksum (blueprint "Assets and external
// resources"). texts.test.ts keeps this list, the files and the tables in step.
export const TEXT_SOURCES: readonly TextSource[] = [
  {
    file: 'tensorflow-tfjs-4.22.0-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/tensorflow/tfjs/tfjs-v4.22.0/LICENSE'],
    sha256: 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
  },
  {
    file: 'tensorflow-tfjs-layers-4.22.0-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/tensorflow/tfjs/tfjs-v4.22.0/tfjs-layers/LICENSE'],
    sha256: 'a79c269bc0e74de72571cea54c5f92ed74cbc6e8d1250a9fdb40357383d9dc4b',
  },
  {
    file: 'onnxruntime-1.21.0-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/microsoft/onnxruntime/v1.21.0/LICENSE'],
    sha256: '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c',
  },
  {
    file: 'onnxruntime-89f8206ba4-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/microsoft/onnxruntime/89f8206ba4/LICENSE'],
    sha256: '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c',
  },
  {
    file: 'onnxruntime-89f8206ba4-ThirdPartyNotices.txt',
    sources: [
      'https://raw.githubusercontent.com/microsoft/onnxruntime/89f8206ba4/ThirdPartyNotices.txt',
    ],
    sha256: 'e9e90971a8e75a9a8ac0c6412e29c1202d079998389915aa485f46c816c3b4cc',
  },
  {
    file: 'seedrandom-3.0.5-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/davidbau/seedrandom/3.0.5/README.md',
      'https://raw.githubusercontent.com/davidbau/seedrandom/3.0.5/lib/alea.js',
    ],
    sha256: '7c5139e697ee315479a9240cf92f626f90b1999388f8a794196feb4d9488381a',
  },
  {
    // brotli.js ships no licence file: its readme's MIT, then its decoder's Google header and Apache 2.0.
    // 2.1.0 has no tag; this commit's readme.md and dec/ match the npm package byte for byte.
    file: 'brotli-2.1.0-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/foliojs/brotli.js/4011e59a5c35bb602f3e97f114727aa662f795f7/readme.md',
      'https://raw.githubusercontent.com/foliojs/brotli.js/4011e59a5c35bb602f3e97f114727aa662f795f7/dec/decode.js',
      'https://www.apache.org/licenses/LICENSE-2.0.txt',
    ],
    sha256: '1188bf6a4e3fd54b83815a569eac3ccd23e67db31558933671d4c49c316ab32b',
  },
  {
    // dfa ships no licence file; its README states MIT. 2.0.0 has no tag; this is its version commit.
    file: 'dfa-2.0.0-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/foliojs/dfa/0205982a2a4fff76a43ca0b678460925b409e1e9/README.md',
    ],
    sha256: '1c67df5e5f8984ae8e70d545a2afee51c4be1d24c6d23d349724060111177fb1',
  },
  {
    file: 'resvg-js-2.6.2-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/yisibl/resvg-js/v2.6.2/LICENSE'],
    sha256: '1f256ecad192880510e84ad60474eab7589218784b9a50bc7ceee34c2b91f1d5',
  },
  {
    file: 'xnnpack-5e8033a-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/google/XNNPACK/5e8033a72a8d0f1c2b1f06e29137cc697c6b661d/LICENSE',
    ],
    sha256: '63f519e15726f4c4f830bd958f694c84fecb4e0a4cacc527d2696bb71ef95ada',
  },
  {
    file: 'fp16-3c54eac-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/Maratyszcza/FP16/3c54eacb74f6f5e39077300c5564156c424d77ba/LICENSE',
    ],
    sha256: '17e4f539024be2749ee729d1e2f01d24cef12ece8c9bf18e91a4349be29c80bf',
  },
  {
    file: 'fxdiv-b408327-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/Maratyszcza/FXdiv/b408327ac2a15ec3e43352421954f5b1967701d1/LICENSE',
    ],
    sha256: '7cac00006125b1486a27e4801ed66357236e984c540bd323945ab7b66b078ec3',
  },
  {
    file: 'pthreadpool-545ebe9-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/Maratyszcza/pthreadpool/545ebe9f225aec6dca49109516fac02e973a3de2/LICENSE',
    ],
    sha256: '955604be43dc2c71940b5285e59ba60bd5132953ada8ca2292042817349d9399',
  },
  {
    file: 'cpuinfo-ed8b86a-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/pytorch/cpuinfo/ed8b86a253800bafdb7b25c5c399f91bff9cb1f3/LICENSE',
    ],
    sha256: '8e7e60636c3aa0cb03571a1a841ce5697f9551ff92b3c426c2561613d15ade70',
  },
  {
    file: 'clog-d5e37ad-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/pytorch/cpuinfo/d5e37adf1406cf899d7d9ec1d317c47506ccb970/LICENSE',
    ],
    sha256: '3a1fcacb580eebdadcdaa7c2041acd36e800d88dd249ea71fff1c9f116bccfd9',
  },
  {
    file: 'psimd-072586a-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/Maratyszcza/psimd/072586a71b55b7f8c584153d223e95687148a900/LICENSE',
    ],
    sha256: '984ce1e0b8ee89d234e28b960381f240e03a07a8031f35012f9c3256f56964e2',
  },
  {
    file: 'quaternius-modular-characters-CC0.txt',
    sources: [
      'https://quaternius.com/packs/ultimatemodularcharacters.html',
      'https://quaternius.com/packs/ultimatemodularwomen.html',
    ],
    sha256: '66dc6f00dfdaa066a414379a294f30e2b0c31d3c7e100c2e11bd88132488885e',
  },
  {
    file: 'emscripten-3.1.28-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/emscripten-core/emscripten/3.1.28/LICENSE'],
    sha256: '51aea7641f81d560eb039bc97ce35e2517e2656fe8731eb49ce6a18498eb22fe',
  },
  {
    file: 'clipper2-1.5.2-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/AngusJohnson/Clipper2/Clipper2_1.5.2/LICENSE'],
    sha256: 'c9bff75738922193e67fa726fa225535870d2aa1059f91452c411736284ad566',
  },
  {
    file: 'tiny-skia-0.10.0-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/RazrFalcon/tiny-skia/v0.10.0/LICENSE'],
    sha256: '6d41e05f1d54fe726997cb0334ec539f1dff50600b1d5d90462ec2b392770ced',
  },
  {
    file: 'inter-3.19-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/rsms/inter/v3.19/LICENSE.txt'],
    sha256: '4d7d9c95e7d7f2f0ebf76d5e0b344826b74e903a34028ee18ab54bb639e45906',
  },
  {
    file: 'natural-earth-5.1.2-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/LICENSE.md'],
    sha256: '2631b5b39b6d1acc56de75235109b5af2dbb4b0ac5a127b6f06185977247fd4b',
  },
  {
    file: 'lucide-1.52.0-LICENSE.txt',
    sources: ['https://unpkg.com/lucide-static@1.52.0/LICENSE'],
    sha256: 'b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57',
  },
  {
    file: 'drawio-31.7.0-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/jgraph/drawio/v31.7.0/LICENSE'],
    sha256: 'c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4',
  },
  // @better-auth/utils declares MIT but published 0.5.0 before its repository had a LICENSE; this is
  // the text it then added, pinned to that commit (liveworkspace.app's accounts worker ships it).
  {
    file: 'better-auth-utils-ef52288-LICENSE.txt',
    sources: [
      'https://raw.githubusercontent.com/better-auth/utils/ef522888b7b2ff77ca13f0afb476dfae8f297862/LICENSE',
    ],
    sha256: 'b5052b5db9a8720634e5243aaf019269ddd93c2e43f46a09f72b99e0004c8680',
  },
  {
    file: 'feather-4.29.2-LICENSE.txt',
    sources: ['https://raw.githubusercontent.com/feathericons/feather/v4.29.2/LICENSE'],
    sha256: '308028e93fcf84972523cdf6e616f73168546b4953895f516d01287f16fe7bee',
  },
];
