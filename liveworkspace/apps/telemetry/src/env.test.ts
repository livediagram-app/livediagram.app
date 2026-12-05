import { TELEMETRY_APPS } from '@liveworkspace/telemetry';
import { describe, expect, it } from 'vitest';
import { appKeys } from './env';
import { testEnv } from './test-env';

describe('appKeys', () => {
  it('gives each app its own key, and none to an app whose key is unset', () => {
    const env = testEnv({
      TELEMETRY_KEY_LIVEDIAGRAM: 'diagram',
      TELEMETRY_KEY_LIVEPLANNER: 'planner',
    });
    expect(appKeys(env, 'livediagram.app')).toEqual(['diagram']);
    expect(appKeys(env, 'liveplanner.app')).toEqual(['planner']);
    expect(appKeys(env, 'livedocuments.app')).toEqual([]);
    expect(appKeys(env, 'livedesign.app')).toEqual([]);
    const keys = TELEMETRY_APPS.map(
      (app) =>
        appKeys(
          {
            ...env,
            TELEMETRY_KEY_LIVEDOCUMENTS: 'docs',
            TELEMETRY_KEY_LIVEDESIGN: 'design',
            TELEMETRY_KEY_LIVEHUDDLE: 'huddle',
          },
          app,
        )[0],
    );
    expect(new Set(keys).size).toBe(TELEMETRY_APPS.length);
  });

  it("adds the key's _NEXT while a rotation runs", () => {
    const env = testEnv({
      TELEMETRY_KEY_LIVEDIAGRAM: 'old',
      TELEMETRY_KEY_LIVEDIAGRAM_NEXT: 'new',
    } as never);
    expect(appKeys(env, 'livediagram.app')).toEqual(['old', 'new']);
  });
});
