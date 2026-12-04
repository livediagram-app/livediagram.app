// This CLI as @liveworkspace/cli-kit's shared modules name it: the `livediagram` command and its LIVEDIAGRAM_ environment
// variables, inside the one `liveworkspace` package (liveworkspace/docs/specs/023-cli/cli.md), whose version, npm
// package, OAuth client and config folder it shares.

import { suiteProduct, type CliProduct } from '@liveworkspace/cli-kit/product';

export const PRODUCT: CliProduct = suiteProduct('livediagram', 'LIVEDIAGRAM');
