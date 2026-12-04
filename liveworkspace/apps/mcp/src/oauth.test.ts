// The one MCP's built-in clients are the one CLI (liveworkspace/docs/specs/023-cli/cli.md "Sign-in") and the apps' old
// CLIs (liveworkspace/docs/specs/021-mcp/mcp.md "The app MCPs retire"), each as its own api-schema names it, so an old
// install signing in here is the client it always was.
import * as livedesign from '@livedesign/api-schema';
import * as livediagram from '@livediagram/api-schema';
import * as livedocuments from '@livedocuments/api-schema';
import * as liveknowledge from '@liveknowledge/api-schema';
import * as liveplanner from '@liveplanner/api-schema';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { describe, expect, it } from 'vitest';
import { CLI_CLIENTS } from './oauth';

describe('CLI clients', () => {
  it('names the one CLI as the kit does, and every app CLI as its api-schema does', () => {
    const products = [livediagram, livedocuments, liveplanner, livedesign, liveknowledge];
    expect(Object.keys(CLI_CLIENTS).toSorted()).toEqual(
      [SUITE.clientId, ...products.map((p) => p.CLI_CLIENT_ID)].toSorted(),
    );
    expect(CLI_CLIENTS[SUITE.clientId]!.clientName).toBe('liveworkspace CLI');
    for (const p of products)
      expect(CLI_CLIENTS[p.CLI_CLIENT_ID]!.clientName).toBe(p.CLI_CLIENT_NAME);
  });
});
