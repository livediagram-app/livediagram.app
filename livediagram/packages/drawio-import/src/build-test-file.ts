// A draw.io file built for tests and CPU budgets (docs/specs/024-agents/mcp-export-history-import.md "Cost"): `nodes`
// boxes in a grid, each joined to the next by an orthogonal edge, every label HTML, every tenth box a decision, saved
// as draw.io saves it, plain or with its page compressed (base64 of raw deflate of the URI-encoded model,
// draw.io's Graph.compress). Node-only (node:zlib): a test helper, never shipped.
import { deflateRawSync } from 'node:zlib';

const escapeAttribute = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The mxGraphModel of `nodes` boxes and `nodes - 1` edges. */
export function drawioModel(nodes: number): string {
  const cells: string[] = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>'];
  for (let i = 0; i < nodes; i++) {
    const decision = i % 10 === 9;
    const style = decision
      ? 'rhombus;whiteSpace=wrap;html=1;fillColor=#fff2cc;strokeColor=#d6b656;'
      : 'rounded=1;whiteSpace=wrap;html=1;fillColor=#dae8fc;strokeColor=#6c8ebf;';
    const label = escapeAttribute(
      decision ? `<b>Check ${i}</b>` : `Step ${i}<br><i>owner ${i % 7}</i>`,
    );
    cells.push(
      `<mxCell id="n${i}" value="${label}" style="${style}" vertex="1" parent="1">` +
        `<mxGeometry x="${(i % 10) * 200}" y="${Math.floor(i / 10) * 150}" width="120" height="60" as="geometry"/>` +
        '</mxCell>',
    );
  }
  for (let i = 1; i < nodes; i++) {
    cells.push(
      `<mxCell id="e${i}" value="${i % 10 === 0 ? 'yes' : ''}" ` +
        'style="edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=block;" ' +
        `edge="1" parent="1" source="n${i - 1}" target="n${i}">` +
        '<mxGeometry relative="1" as="geometry"/></mxCell>',
    );
  }
  return `<mxGraphModel dx="1000" dy="800" grid="1" gridSize="10"><root>${cells.join('')}</root></mxGraphModel>`;
}

/** The model in an mxfile, its one page plain or compressed. */
export function drawioFile(nodes: number, compressed: boolean): string {
  const model = drawioModel(nodes);
  const body = compressed
    ? deflateRawSync(Buffer.from(encodeURIComponent(model), 'latin1')).toString('base64')
    : model;
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    `<mxfile host="app.diagrams.net" name="Pipeline"><diagram id="p1" name="Flow">${body}</diagram></mxfile>`
  );
}
