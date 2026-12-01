// A theme id field for the MCP create and add_tab tools (docs/specs/015-api/mcp-server.md, each product's): an id
// the product's catalogue holds. An unknown one (a typo, a label such as "Ocean") was taken silently as the Default
// scheme, so the answer claimed a theme the tab never wore; the input check refuses it, naming the ids.
import { z } from 'zod';

export function themeIdSchema(themes: readonly { id: string }[]) {
  const ids = themes.map((t) => t.id);
  return z.string().refine((id) => ids.includes(id), {
    message: `Unknown theme. One of: ${ids.join(', ')}.`,
  });
}
