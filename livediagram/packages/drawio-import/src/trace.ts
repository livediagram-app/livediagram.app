// Where the importer's trace lines go (docs/specs/003-system-architecture/console-logging.md): the editor binds its
// debugLog once at startup (apps/editor/lib/workbench-bindings.ts), so its debug flag decides as for every other line.
// Unbound (a Worker, a unit test) they go nowhere. A binding, not an import of the workbench logger, so the package
// carries no browser code into a Worker.

type Trace = (message: string, ...details: unknown[]) => void;

let sink: Trace | null = null;

/** Sends the importer's trace lines to `trace` from now on. */
export function bindDrawioTrace(trace: Trace): void {
  sink = trace;
}

/** A trace line: `message` carries its fingerprint (`[drawio-import] page`), `details` anything after. */
export function debugLog(message: string, ...details: unknown[]): void {
  sink?.(message, ...details);
}
