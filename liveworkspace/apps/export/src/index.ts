// Download Your Data's service (liveworkspace/docs/specs/003-accounts/data-export.md): the internal routes accounts
// calls (routes.ts), and the Durable Object that builds each export (job/durable-object.ts). A Worker entry exports its
// handler and its object's class alone.

import {
  serviceKeys,
  serviceKeysHandler,
  serviceKeysObject,
} from '@liveworkspace/api-kit/service-keys';
import type { Env } from './env';
import type { ExportObject } from './routes';
import { handle } from './routes';

import { DataExport as DataExportObject } from './job/durable-object';
// Through the service keys' wrapper (liveworkspace/docs/specs/001-platform-scope/service-keys.md): while a rotation
// switches this Worker's senders, its handlers and Durable Objects read each key's new value.
export const DataExport = serviceKeysObject(DataExportObject);

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handle(request, {
        key: serviceKeys(env, 'EXPORT_KEY_ACCOUNTS'),
        object: (key) => {
          if (!env.DATA_EXPORT) throw new Error('export: no DATA_EXPORT binding');
          return env.DATA_EXPORT.get(env.DATA_EXPORT.idFromName(key)) as unknown as ExportObject;
        },
        file: async (r2Key) => {
          const object = await env.EXPORTS?.get(r2Key);
          return object ? { body: object.body, size: object.size } : null;
        },
        now: () => Date.now(),
      });
    } catch (err) {
      console.error('[export] request failed', String(err));
      return Response.json({ error: 'unavailable' }, { status: 503 });
    }
  },
};

export default serviceKeysHandler(worker);
