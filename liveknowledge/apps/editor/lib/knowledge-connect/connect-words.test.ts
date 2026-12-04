import { describe, expect, it } from 'vitest';
import { accessRows, connectRole, firstPrompt, reachLine, writingLine } from './connect-words';

// docs/specs/030-knowledgebase/mcp-connect.md "The view" 3, knowledgebase-for-agents.md "Share roles".
describe('what a connection may do here', () => {
  it('follows the role', () => {
    expect(connectRole({ manageAgents: true, makePages: true })).toBe('editor');
    expect(connectRole({ manageAgents: false, makePages: true })).toBe('participant');
    expect(connectRole({ manageAgents: false, makePages: false })).toBe('viewer');
  });

  it('reads for everyone, suggests for a writer, writes only for an Editor, as AI Editing allows', () => {
    const yours = (role: Parameters<typeof accessRows>[0]) =>
      accessRows(role).map((row) => [row.title, row.yours, row.granted]);
    expect(yours('editor')).toEqual([
      ['Reads', 'Yes', true],
      ['Suggests Edits', 'Yes, unless Read-Only', true],
      ['Writes', 'As AI Editing Allows', true],
    ]);
    expect(yours('participant')[2]).toEqual(['Writes', 'Only an Editor’s', false]);
    expect(yours('viewer')[1]).toEqual(['Suggests Edits', 'Not for a Viewer', false]);
    expect(accessRows('viewer')[2]!.about).toContain(
      'as far as the knowledgebase’s AI Editing allows',
    );
  });

  // AI Editing is the one control (Work Tracker 1542): no line names a per-connection permission.
  it('says AI Editing decides writing, to an Editor, and who writes, to anyone else', () => {
    expect(writingLine('editor')).toContain(
      'this knowledgebase’s AI Editing, the same for every agent',
    );
    expect(writingLine('viewer')).toContain('Only an Editor’s connection writes pages');
    for (const role of ['editor', 'participant', 'viewer'] as const)
      expect(writingLine(role)).not.toMatch(/Allow Writing|its card/);
  });

  it('names the knowledgebase in the prompt and the reach line', () => {
    expect(firstPrompt('Handbook')).toBe(
      'Search my liveknowledge knowledgebase "Handbook" and tell me in five lines what it covers. Name the pages you read.',
    );
    expect(reachLine('Handbook')).toContain('“Handbook”');
  });
});
