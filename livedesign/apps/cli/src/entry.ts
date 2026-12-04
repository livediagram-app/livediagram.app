// The livedesign CLI as the one `liveworkspace` package runs it (liveworkspace/docs/specs/023-cli/cli.md): its command
// from argv to an exit code, and the real io it runs on. The package's `livedesign` command is
// `liveworkspace design …`.

export { run } from './main';
export { nodeIo } from '@liveworkspace/cli-kit/node-io';
