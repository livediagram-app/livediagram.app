import { defineProject } from '@liveworkspace/vitest-config';

// The rooms' shared session code (room/sessions) is held at 100%: five products' sockets, grants and roster run on
// it, so a gap there leaves a lapsed grant's socket open or sends someone another person's frames.
// Likewise the rooms' storage glue (room/storage): a gap there loses what the index or the data export is told, or
// leaves a closed account's name behind.
export default defineProject({
  test: {
    coverage: {
      thresholds: {
        'src/room/sessions/**.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/room/storage/**.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
      },
    },
  },
});
