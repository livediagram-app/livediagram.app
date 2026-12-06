import { describe, expect, it } from 'vitest';
import { parseConfig } from './config-file';
import { resolveCredential, signInHint } from './credentials';
import { debugLog } from './debug';
import { envSetting, suiteProduct } from './product';
import { resolveProfile } from './profiles';
import { SUITE } from './suite';
import { fakeIo, TOKEN } from './testing/fake-io';
import { skipReason } from './update-check';

// The one CLI (liveworkspace/docs/specs/023-cli/cli.md): every app's CLI shares the suite's package, version, client,
// config folder and variables, and keeps its own name, host and variables beside them.
const DIAGRAM = suiteProduct('livediagram', 'LIVEDIAGRAM');
const PLANNER = suiteProduct('liveplanner', 'LIVEPLANNER');
const OTHER_TOKEN = `lwt_${'b'.repeat(43)}`;

describe('an app inside the suite', () => {
  it("shares the suite's package, version, client and home, and keeps its own name", () => {
    expect(DIAGRAM).toEqual({
      name: 'livediagram',
      envPrefix: 'LIVEDIAGRAM',
      npmPackage: 'liveworkspace',
      version: SUITE.version,
      clientId: 'liveworkspace-cli',
      home: { name: 'liveworkspace', envPrefix: 'LIVEWORKSPACE' },
    });
  });

  it("reads a setting by the suite's variable first, then the app's", () => {
    expect(envSetting({ LIVEWORKSPACE_X: 'a', LIVEDIAGRAM_X: 'b' }, DIAGRAM, 'X')).toBe('a');
    expect(envSetting({ LIVEDIAGRAM_X: 'b' }, DIAGRAM, 'X')).toBe('b');
    expect(envSetting({}, DIAGRAM, 'X')).toBeUndefined();
  });

  it('takes LIVEWORKSPACE_TOKEN before the app token, and either alone', async () => {
    const both = fakeIo(DIAGRAM, {
      env: { LIVEWORKSPACE_TOKEN: TOKEN, LIVEDIAGRAM_TOKEN: OTHER_TOKEN },
    });
    expect(await resolveCredential(both, DIAGRAM, 'default')).toEqual({
      token: TOKEN,
      source: 'env',
    });
    const app = fakeIo(DIAGRAM, { env: { LIVEDIAGRAM_TOKEN: OTHER_TOKEN } });
    expect((await resolveCredential(app, DIAGRAM, 'default'))?.token).toBe(OTHER_TOKEN);
    const blank = fakeIo(DIAGRAM, {
      env: { LIVEWORKSPACE_TOKEN: ' ', LIVEDIAGRAM_TOKEN: OTHER_TOKEN },
    });
    expect((await resolveCredential(blank, DIAGRAM, 'default'))?.token).toBe(OTHER_TOKEN);
    const wrong = fakeIo(DIAGRAM, { env: { LIVEWORKSPACE_TOKEN: 'nope' } });
    await expect(resolveCredential(wrong, DIAGRAM, 'default')).rejects.toThrow(
      'LIVEWORKSPACE_TOKEN is not an API token',
    );
  });

  it("reads one profile's host for each app by the app's name, else its host", () => {
    const config = parseConfig(
      [
        '[profiles.local]',
        'livediagram = "http://localhost:3101"',
        'host = "http://localhost:9999"',
        'unknown = "kept out"',
        'livetrue = true',
      ].join('\n'),
      'config.toml',
    );
    expect(config.profiles['local']).toEqual({
      host: 'http://localhost:9999',
      apps: { livediagram: 'http://localhost:3101' },
    });
    const io = fakeIo(DIAGRAM, { env: { LIVEWORKSPACE_PROFILE: 'local' } });
    expect(resolveProfile({}, io, config, DIAGRAM)).toEqual({
      name: 'local',
      host: 'http://localhost:3101',
      source: 'env',
    });
    expect(resolveProfile({}, io, config, PLANNER).host).toBe('http://localhost:9999');
    const byApp = fakeIo(PLANNER, { env: { LIVEPLANNER_PROFILE: 'local' } });
    expect(resolveProfile({}, byApp, config, PLANNER).name).toBe('local');
  });

  it("turns debug lines and the update check on and off by the suite's variables too", () => {
    const io = fakeIo(DIAGRAM, { env: { LIVEWORKSPACE_DEBUG: '1' }, stderrIsTTY: true });
    debugLog(io, DIAGRAM)('on');
    expect(io.err()).toBe('[cli] on\n');
    const quiet = fakeIo(DIAGRAM, {
      env: { LIVEWORKSPACE_NO_UPDATE_CHECK: '1' },
      stderrIsTTY: true,
    });
    expect(skipReason(quiet, DIAGRAM)).toBe('opted-out');
  });

  it('offers the one sign-in fix, naming the suite token', () => {
    expect(signInHint(DIAGRAM)).toBe('livediagram auth login, or set LIVEWORKSPACE_TOKEN');
    expect(signInHint(PLANNER)).toBe('liveplanner auth login, or set LIVEWORKSPACE_TOKEN');
  });
});
