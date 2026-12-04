import { defineProject } from '@liveworkspace/vitest-config';

// The suite's routing runs on fakes (an in-memory CliIo and stand-in apps), so every line and branch is covered except
// the process wiring in src/bin (docs/specs/023-cli/blueprints/cli.md "Testing").
export default defineProject({
  test: {
    coverage: {
      exclude: ['src/bin/**'],
      thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
    },
  },
});
