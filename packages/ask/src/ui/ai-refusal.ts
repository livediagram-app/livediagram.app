// A refusal an app's AI api names (livedesign's Model AI, and any app's AI that changes its open item): its code, its
// fixed words as the api wrote them, and for a key that failed, whose key and how (never any part of the key), for
// the source line. Anything the api did not name reads as null, for the caller's own failure words.
import { readAiKeyFailure, type AiKeyFailure } from '@liveworkspace/ai/key-failure';

export class AiRefusal<C extends string = string> extends Error {
  readonly status: number;
  readonly code: C;
  readonly aiKey: AiKeyFailure | null;
  constructor(status: number, code: C, message: string, aiKey: AiKeyFailure | null = null) {
    super(message);
    this.name = 'AiRefusal';
    this.status = status;
    this.code = code;
    this.aiKey = aiKey;
  }
}

/** The refusal a response carries, when its code is one of `codes` and it has words; else null. */
export async function aiRefusalOf<C extends string>(
  res: Response,
  codes: readonly C[],
): Promise<AiRefusal<C> | null> {
  const body = (await res
    .clone()
    .json()
    .catch(() => null)) as { error?: unknown; message?: unknown } | null;
  if (!body || typeof body.error !== 'string' || typeof body.message !== 'string') return null;
  if (!(codes as readonly string[]).includes(body.error)) return null;
  return new AiRefusal(res.status, body.error as C, body.message, readAiKeyFailure(body));
}
