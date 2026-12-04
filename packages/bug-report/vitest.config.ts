import { defineProject } from '@liveworkspace/vitest-config';

// The contract runs under node; the dialog, picker and redaction under jsdom, by their file's `@vitest-environment`
// line. modern-screenshot draws only in a real browser, so capture's tests hand it a stand-in.
export default defineProject({
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: { dedupe: ['react', 'react-dom'] },
  test: {
    setupFiles: ['@liveworkspace/vitest-config/react-cleanup'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['**/*.{test,spec}.*', '**/*.d.ts', 'src/index.ts', 'src/ui/index.ts'],
      thresholds: { lines: 90, branches: 85, functions: 90, statements: 90 },
    },
  },
});
