import { defineProject } from '@liveworkspace/vitest-config';

// The rooms' shared session code (room/sessions) is held at 100%: five products' sockets, grants and roster run on
// it, so a gap there leaves a lapsed grant's socket open or sends someone another person's frames.
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        'src/room/sessions/**.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
