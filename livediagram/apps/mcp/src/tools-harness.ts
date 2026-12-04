// A fake api behind registerTools for the tool tests: it records the documents posted and the changesets sent, and
// answers each changeset with `lint` (null by default) and every tab read with the first tab, or a new one.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '@liveworkspace/mcp-kit/env';
import type { LintReport } from '@livediagram/api-schema';
import { registerTools } from './tools';

export type Tab = { theme?: string; finish?: string; font?: string; templateChosen?: boolean };
export type Answer = {
  isError?: boolean;
  content: { text: string }[];
  structuredContent: Record<string, unknown>;
};

export function toolsHarness(
  firstTab: Record<string, unknown> = { id: 't0', name: 'Main', rev: 1, elements: [] },
  lint: LintReport | null = null,
  // The answer's notes (a replace drawn other than as asked); absent, an answer as older apis gave.
  notes?: string[],
) {
  const posted: { tabs: Tab[] }[] = [];
  const changesets: { replace?: Record<string, unknown> }[] = [];
  const handlers = new Map<string, (args: unknown, extra: unknown) => Promise<unknown>>();
  const server = {
    registerTool: (
      name: string,
      _config: unknown,
      h: (args: unknown, extra: unknown) => Promise<unknown>,
    ) => handlers.set(name, h),
  } as unknown as McpServer;
  const env = {
    API: {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        const path = url.pathname.replace(/^\/api/, '');
        if (path === '/events') return new Response(null, { status: 204 });
        if (url.searchParams.get('view') === 'lint') return new Response('down', { status: 503 });
        if (request.method === 'POST' && path === '/documents') {
          posted.push(await request.json<{ tabs: Tab[] }>());
          return Response.json({ document: { id: 'd', folderId: null, teamId: null } });
        }
        if (path.endsWith('/changesets')) {
          changesets.push(await request.json<{ replace?: Record<string, unknown> }>());
          return Response.json({
            dryRun: false,
            changeset: { id: 'cs', rev: 2 },
            results: [],
            text: '',
            warnings: [],
            ...(notes ? { notes } : {}),
            lint,
          });
        }
        if (path.endsWith('/tabs/t0')) return Response.json({ tab: firstTab });
        if (/\/tabs\/[^/]+$/.test(path))
          return Response.json({ tab: { id: 'tn', name: 'New', rev: 2, elements: [] } });
        if (/^\/documents\/[^/]+$/.test(path))
          return Response.json({
            document: { id: 'd', name: 'Doc', tabs: [{ id: 't0', name: 'Main', orderIndex: 0 }] },
          });
        return Response.json({});
      },
    },
  } as unknown as Env;
  registerTools(server, env);
  const call = async (tool: string, args: Record<string, unknown>) =>
    (await handlers.get(tool)!(args, { authInfo: { token: 'tok' } })) as Answer;
  return { call, posted, changesets };
}
