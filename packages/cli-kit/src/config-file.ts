// `config.toml` (blueprint CLI5, liveworkspace/docs/specs/023-cli/cli.md "Hosts and profiles"): the subset it uses,
// read by hand: top-level `key = value` lines and `[profiles.<name>]` tables of the same, where `host` is any app's
// host and `<app> = "…"` (`livediagram = "http://localhost:3101"`) one app's. Strings in double quotes, booleans bare. A line that does not
// read is a usage error naming the file and the line.

import { CliError } from './cli-error';
import { EXIT } from './exit-codes';

// A profile's hosts: `host` for every app it does not name, `apps` by app name.
export type ConfigProfile = { host?: string; apps?: Record<string, string> };

export type ConfigFile = {
  defaultProfile?: string;
  telemetry?: boolean;
  profiles: Record<string, ConfigProfile>;
};

const VALUE = /^("(?:[^"\\]|\\.)*"|true|false)$/;

// A line up to the first `#` that follows whitespace outside a quoted string: a trailing comment off, by a linear scan
// rather than a pattern like `/\s+#.*$/`, which is quadratic on a long run of whitespace (CodeQL js/polynomial-redos).
// A `#` inside a value (`host = "https://example.com/ #x"`) is part of the value.
function withoutComment(raw: string): string {
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quoted && c === '\\') i++;
    else if (c === '"') quoted = !quoted;
    else if (!quoted && c === '#' && i > 0 && /\s/.test(raw[i - 1]!)) return raw.slice(0, i);
  }
  return raw;
}

export function parseConfig(text: string, path: string): ConfigFile {
  // Profiles keyed by a name the file chose: a null-prototype map, so `[profiles.__proto__]` (or `constructor`) is an
  // ordinary profile rather than a write onto Object.prototype, and a lookup by name never finds an inherited member.
  const config: ConfigFile = { profiles: Object.create(null) as ConfigFile['profiles'] };
  let table: string | null = null;
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = withoutComment(raw).trim();
    if (line === '' || line.startsWith('#')) return;
    const fail = () =>
      new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `${path} line ${index + 1} does not read: ${raw.trim()}`,
      });
    const header = /^\[profiles\.([A-Za-z0-9_-]+)\]$/.exec(line);
    if (header) {
      table = header[1]!;
      config.profiles[table] ??= {};
      return;
    }
    const pair = /^([a-z_]+)\s*=\s*(\S.*)$/.exec(line);
    if (!pair || !VALUE.test(pair[2]!)) throw fail();
    const [, key, rawValue] = pair;
    // The pattern lets any backslash escape (or a raw tab) through; one JSON does not read is the same usage error.
    let value: unknown;
    try {
      value = JSON.parse(rawValue!);
    } catch {
      throw fail();
    }
    if (table !== null) {
      if (typeof value !== 'string') return;
      const profile = config.profiles[table]!;
      if (key === 'host') profile.host = value;
      else if (/^live[a-z]+$/.test(key!))
        (profile.apps ??= Object.create(null) as Record<string, string>)[key!] = value;
      return;
    }
    if (key === 'default_profile' && typeof value === 'string') config.defaultProfile = value;
    if (key === 'telemetry' && typeof value === 'boolean') config.telemetry = value;
  });
  return config;
}

// The config text with `telemetry` set at the top level, kept beside every other line (CLI5).
export function withTelemetry(text: string, on: boolean): string {
  const lines = text === '' ? [] : text.split(/\r?\n/);
  const firstTable = lines.findIndex((line) => line.trim().startsWith('['));
  const topEnd = firstTable === -1 ? lines.length : firstTable;
  const at = lines.slice(0, topEnd).findIndex((line) => /^\s*telemetry\s*=/.test(line));
  const line = `telemetry = ${on}`;
  if (at !== -1) lines[at] = line;
  else lines.splice(0, 0, line);
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return `${lines.join('\n')}\n`;
}
