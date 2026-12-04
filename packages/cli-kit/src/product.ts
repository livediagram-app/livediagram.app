// What a product's CLI is, as the shared modules need it: the command and the names that follow from it. Every app's
// CLI ships inside the one `liveworkspace` package (suite.ts), whose config folder, token and settings it shares.

import { SUITE } from './suite';

export type CliHome = { readonly name: string; readonly envPrefix: string };

export type CliProduct = {
  // The app's command ('livediagram'): its own site (https://www.<name>.app), its cache folder under the suite's, and
  // the `X-<Name>-Client: cli` and `User-Agent: <name>-cli/<version>` its requests send.
  readonly name: string;
  // The app's environment variables' prefix: `<PREFIX>_HOST`, and after the suite's, `<PREFIX>_TOKEN`, `<PREFIX>_DEBUG`.
  readonly envPrefix: string;
  // The package npm publishes it in (the suite's).
  readonly npmPackage: string;
  // The CLI's own version (the suite's).
  readonly version: string;
  // The OAuth client it signs in as, built into its host's authorization server.
  readonly clientId: string;
  // Where its config, credentials and settings live, shared by every app: the suite.
  readonly home: CliHome;
};

// An app's CLI as part of the suite: its own name and prefix, the suite's package, version, client and home.
export const suiteProduct = (name: string, envPrefix: string): CliProduct => ({
  name,
  envPrefix,
  npmPackage: SUITE.npmPackage,
  version: SUITE.version,
  clientId: SUITE.clientId,
  home: { name: SUITE.name, envPrefix: SUITE.envPrefix },
});

// A setting by the suite's variable first, then the app's own (`LIVEWORKSPACE_DEBUG`, then `LIVEDIAGRAM_DEBUG`).
export function envSetting(
  env: Readonly<Record<string, string | undefined>>,
  product: Pick<CliProduct, 'envPrefix' | 'home'>,
  suffix: string,
): string | undefined {
  return env[`${product.home.envPrefix}_${suffix}`] ?? env[`${product.envPrefix}_${suffix}`];
}
