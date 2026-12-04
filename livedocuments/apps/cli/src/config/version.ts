// The CLI's own version, and the host's floor for writes (blueprint CLI13).

import { SUITE } from '@liveworkspace/cli-kit/suite';
import { upgradeHint } from '@liveworkspace/cli-kit/version';

export { isBelow } from '@liveworkspace/cli-kit/version';

// The one CLI's version (liveworkspace/docs/specs/023-cli/cli.md "Updates").
export const CLI_VERSION: string = SUITE.version;

// The package npm publishes every app's CLI in; `livedocuments` is one of the commands it installs.
export const NPM_PACKAGE: string = SUITE.npmPackage;

export const UPGRADE_HINT = upgradeHint(NPM_PACKAGE);
