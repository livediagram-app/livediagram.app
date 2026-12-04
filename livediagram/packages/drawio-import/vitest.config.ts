import { defineProject } from '@liveworkspace/vitest-config';

// The draw.io importer is pure (docs/specs/020-import-export/drawio-import.md "Where it lives"): Node by default, so
// the Worker path (the package's XML and HTML readers) is what most suites run; files that hold the browser's own
// HTML parse to the same answers opt into jsdom with a docblock.
export default defineProject();
