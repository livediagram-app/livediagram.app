// Test helpers shared by the draw.io importer's tests.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseXml, type XmlElement } from './xml';

/** An mxGraphModel element from the XML of its root's children. */
export function model(rootChildren: string, attrs = ''): XmlElement {
  const xml = `<mxGraphModel ${attrs}><root><mxCell id="0"/><mxCell id="1" parent="0"/>${rootChildren}</root></mxGraphModel>`;
  return parseXml(xml);
}

export const vertex = (id: string, style: string, geo: string, extra = '') =>
  `<mxCell id="${id}" style="${style}" vertex="1" ${extra}><mxGeometry ${geo} as="geometry"/></mxCell>`;

export const fixtureBytes = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, '__fixtures__', name)));
