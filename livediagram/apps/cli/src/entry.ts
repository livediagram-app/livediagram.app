// The livediagram CLI as the one `liveworkspace` package runs it (liveworkspace/docs/specs/023-cli/cli.md): its command
// from argv to an exit code, and the real io it runs on. The package's `livediagram` command is
// `liveworkspace diagram …`.

export { run } from './main';
export { nodeIo } from './node-io';
