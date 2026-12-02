// Model AI's call, `POST /api/model-ai` (docs/specs/032-model/blueprints/model-ai.md "The editor"): the model as the
// editor holds it, the instruction and the last few turns, answered with words and at most one change. A refusal the
// api names throws an AiRefusal carrying its fixed words (and, for a key, whose key failed), which the panel says as
// they are; anything else is a failure the panel says in its own words.
import { aiRefusalOf } from '@liveworkspace/ask/ai-turns';
import { MODEL_AI_ERRORS, type ModelAiRequest, type ModelAiResponse } from '@livedesign/api-schema';
import { API_BASE, apiFetch, apiHeaders, expectOk } from '@/lib/api/core';

/** Asks Model AI as `ownerId` (their account's token rides apiHeaders); `signal` stops it. */
export async function askModelAi(
  ownerId: string,
  body: ModelAiRequest,
  signal: AbortSignal,
): Promise<ModelAiResponse> {
  const res = await apiFetch(`${API_BASE}/model-ai`, {
    method: 'POST',
    headers: await apiHeaders(ownerId, { body: true }),
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    const refusal = await aiRefusalOf(res, MODEL_AI_ERRORS);
    if (refusal) throw refusal;
  }
  return expectOk<ModelAiResponse>(res, 'ask Model AI');
}
