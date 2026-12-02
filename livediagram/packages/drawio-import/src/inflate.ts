// Decoding draw.io payloads (docs/specs/020-import-export/blueprints/drawio-import.md step 3): base64, then
// inflated under the import's byte budget (lib/inflate.ts).
import { inflateBytes, type ByteBudget } from './inflate-bytes';

// Bytes as ISO-8859-1, one char per byte, as draw.io reads a PNG chunk (String.fromCharCode). Not
// TextDecoder('latin1'): the Encoding Standard makes that windows-1252, which turns 0x80 to 0x9F into other
// characters. Chunked, so a large page never spreads past the engine's argument limit.
const LATIN1_CHUNK = 0x8000;
export function latin1(bytes: Uint8Array): string {
  let out = '';
  for (let at = 0; at < bytes.length; at += LATIN1_CHUNK) {
    out += String.fromCharCode(...bytes.subarray(at, at + LATIN1_CHUNK));
  }
  return out;
}

export function base64Bytes(text: string): Uint8Array {
  const binary = atob(text.replace(/\s+/g, ''));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

// draw.io's Graph.zapGremlins: C0 controls other than tab, LF, CR.
// oxlint-disable-next-line no-control-regex -- the control range IS the point
const GREMLINS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

/** A compressed `<diagram>` body back to its `mxGraphModel` XML (draw.io's
 *  Graph.decompress: base64, raw inflate, URI-decode). */
export async function decompressDiagram(text: string, budget: ByteBudget): Promise<string> {
  const inflated = latin1(await inflateBytes(base64Bytes(text), 'deflate-raw', budget));
  let decoded: string;
  try {
    decoded = decodeURIComponent(inflated);
  } catch {
    decoded = inflated; // not URI-encoded (D14)
  }
  return decoded.replace(GREMLINS, '');
}
