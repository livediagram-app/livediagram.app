import { defineProject } from '@liveworkspace/vitest-config';

// The model engine is pure (its build/ half runs the manifold kernel) and shared by the editor and the api
// (docs/specs/032-model/blueprints/model-engine.md), so every rule is covered.
export default defineProject({
  test: {
    coverage: {
      thresholds: { lines: 90, branches: 85, functions: 90, statements: 90 },
    },
  },
});
