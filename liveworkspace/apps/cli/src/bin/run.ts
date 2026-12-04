// The process wiring every command of the package shares (docs/specs/023-cli/cli.md "Commands"): the suite's routing,
// each app's own io, @liveworkspace/cli-kit's entry and the one update check. `app` fixes the app for its own command.

import { runBin } from '@liveworkspace/cli-kit/bin';
import { nodeIo } from '@liveworkspace/cli-kit/node-io';
import { suiteProduct } from '@liveworkspace/cli-kit/product';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { binUpdate } from '@liveworkspace/cli-kit/update-check';
import { runSuite } from '../main';

export async function main(app?: string): Promise<void> {
  const io = nodeIo();
  const update = binUpdate(io, suiteProduct(SUITE.name, SUITE.envPrefix));
  await runBin(
    (argv) => runSuite(app ? [app, ...argv] : argv, { io, appIo: (entry) => entry.nodeIo() }),
    io,
    { update },
  );
}
