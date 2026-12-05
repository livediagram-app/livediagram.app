// A fake wrangler for the service keys' tests (liveworkspace/docs/specs/001-platform-scope/blueprints/service-keys.md
// "Testing"): `secret list` and `secret bulk` over an in-memory account, keyed by each Worker's wrangler.toml path.
// Never talks to Cloudflare.

/** An account: config path to { name: value }. A config absent from it is a Worker that doesn't exist. */
export function fakeAccount(initial = {}) {
  const workers = new Map(Object.entries(initial).map(([k, v]) => [k, { ...v }]));
  return {
    workers,
    /** Runs one wrangler call. `fail(args, input)` answering true makes it exit 1. */
    run(args, input, { fail = () => false, echo = false } = {}) {
      const config = args[args.indexOf('--config') + 1];
      if (fail(args, input, config)) return { status: 1, stdout: '', stderr: 'fake: refused' };
      if (args[1] === 'list') {
        if (!workers.has(config))
          return {
            status: 1,
            stdout: '',
            stderr: `✘ [ERROR] This Worker (${config}) was not found.`,
          };
        const names = Object.keys(workers.get(config)).map((name) => ({
          name,
          type: 'secret_text',
        }));
        return { status: 0, stdout: JSON.stringify(names), stderr: '' };
      }
      if (args[1] === 'bulk') {
        const values = JSON.parse(input);
        if (!workers.has(config)) workers.set(config, {});
        const held = workers.get(config);
        for (const [name, value] of Object.entries(values)) {
          if (value === null) delete held[name];
          else held[name] = value;
        }
        // The worst case: a wrangler that prints what it was sent.
        const said = echo ? `received ${input}\n` : '';
        return {
          status: 0,
          stdout: `${said}✨ ${Object.keys(values).length} secrets updated`,
          stderr: '',
        };
      }
      return { status: 1, stdout: '', stderr: `fake: unknown command ${args.join(' ')}` };
    },
  };
}
