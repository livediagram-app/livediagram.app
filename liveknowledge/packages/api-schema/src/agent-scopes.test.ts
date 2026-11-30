import { describe, expect, it } from 'vitest';
import { agentScopesFor, isAgentScope } from './agent-scopes';

describe('agent scopes', () => {
  it('knows a scope by its name', () => {
    expect(isAgentScope('suggest')).toBe(true);
    expect(isAgentScope('admin')).toBe(false);
    expect(isAgentScope(1)).toBe(false);
  });

  it('gives an Editor’s full token every scope, with nothing granted (AI Editing then decides how far)', () => {
    expect(agentScopesFor({ readOnly: false, role: 'edit' })).toEqual(['read', 'suggest', 'write']);
  });

  it('gives a Participant’s full token read and suggest, never write', () => {
    expect(agentScopesFor({ readOnly: false, role: 'participate' })).toEqual(['read', 'suggest']);
  });

  it('holds a read-only token and a Viewer’s agent to read, whatever the role', () => {
    expect(agentScopesFor({ readOnly: true, role: 'edit' })).toEqual(['read']);
    expect(agentScopesFor({ readOnly: true, role: 'participate' })).toEqual(['read']);
    expect(agentScopesFor({ readOnly: false, role: 'view' })).toEqual(['read']);
  });
});
