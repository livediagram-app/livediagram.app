import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CHANGESET_LIST_MAX } from '@livediagram/api-schema';
import {
  CHANGES_DEFAULT_LIMIT,
  EXPORT_SVG_MAX_BYTES,
  IMPORT_TEXT_MAX_CHARS,
  exportDocumentShape,
  importDocumentOutput,
  importDocumentShape,
  IMPORT_READ_FORMATS,
  listChangesShape,
  mcpExportDocument,
  mcpImportDocument,
  mcpListChanges,
  mcpRevertChange,
  revertChangeShape,
} from './export-history-import';

// docs/specs/024-agents/mcp-export-history-import.md: the four tools' inputs, limits and words.
const parse = (shape: z.ZodRawShape, value: unknown) => z.object(shape).safeParse(value);

describe('export_document', () => {
  it('takes svg, png or mermaid and nothing else', () => {
    for (const format of ['svg', 'png', 'mermaid'])
      expect(parse(exportDocumentShape, { documentId: 'd', format }).success).toBe(true);
    expect(parse(exportDocumentShape, { documentId: 'd', format: 'pdf' }).success).toBe(false);
    expect(parse(exportDocumentShape, { documentId: 'd' }).success).toBe(false);
  });

  it('states its SVG cap and that it is read-only', () => {
    expect(mcpExportDocument.behaviour).toBe('read');
    expect(mcpExportDocument.description).toContain(EXPORT_SVG_MAX_BYTES.toLocaleString('en-GB'));
  });
});

describe('list_changes and revert_change', () => {
  it('caps the limit at the route’s own and says the default', () => {
    expect(parse(listChangesShape, { documentId: 'd', limit: CHANGESET_LIST_MAX }).success).toBe(
      true,
    );
    expect(
      parse(listChangesShape, { documentId: 'd', limit: CHANGESET_LIST_MAX + 1 }).success,
    ).toBe(false);
    expect(parse(listChangesShape, { documentId: 'd', limit: 0 }).success).toBe(false);
    expect(listChangesShape.limit.description).toContain(String(CHANGES_DEFAULT_LIMIT));
  });

  it('reverts by a change id, as a destructive tool only an Editor may call', () => {
    expect(parse(revertChangeShape, { documentId: 'd', changesetId: '' }).success).toBe(false);
    expect(mcpListChanges.behaviour).toBe('read');
    expect(mcpRevertChange.behaviour).toBe('destructive');
    expect(mcpRevertChange.description).toContain('Only an Editor');
  });
});

describe('import_document', () => {
  it('takes text up to its cap, a format it reads or names, and a capped name', () => {
    expect(parse(importDocumentShape, { text: 'flowchart LR' }).success).toBe(true);
    expect(parse(importDocumentShape, { text: '' }).success).toBe(false);
    expect(
      parse(importDocumentShape, { text: 'x'.repeat(IMPORT_TEXT_MAX_CHARS + 1) }).success,
    ).toBe(false);
    for (const format of ['mermaid', 'excalidraw', 'drawio', 'plantuml'])
      expect(parse(importDocumentShape, { text: 'x', format }).success).toBe(true);
    expect(parse(importDocumentShape, { text: 'x', format: 'visio' }).success).toBe(false);
    const named = z.object(importDocumentShape).parse({ text: 'x', name: 'n'.repeat(200) });
    expect(named.name!.length).toBeLessThanOrEqual(60);
  });

  it('is a write that names what it reads', () => {
    expect(mcpImportDocument.behaviour).toBe('write');
    expect(mcpImportDocument.description).toContain('draw.io file’s XML');
    expect(mcpImportDocument.description).toContain('PlantUML text');
    expect(mcpImportDocument.description).not.toContain('not read yet');
  });

  it('answers with the format it read', () => {
    const answer = z.object(importDocumentOutput);
    const base = {
      id: 'd',
      documentId: 'd',
      tabId: 't',
      tabCount: 3,
      name: 'n',
      elementCount: 9,
      folder: 'My Work',
      url: 'u',
    };
    for (const format of IMPORT_READ_FORMATS)
      expect(answer.safeParse({ ...base, format }).success).toBe(true);
    expect(answer.safeParse({ ...base, format: 'plantuml' }).success).toBe(true);
    expect(answer.safeParse({ ...base, format: 'visio' }).success).toBe(false);
  });
});
