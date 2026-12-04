// This CLI as @liveworkspace/cli-kit's shared modules name it: the `liveplanner` command and its LIVEPLANNER_ environment
// variables, inside the one `liveworkspace` package (liveworkspace/docs/specs/023-cli/cli.md), whose version, npm
// package, OAuth client and config folder it shares.

import { suiteProduct, type CliProduct } from '@liveworkspace/cli-kit/product';

export const PRODUCT: CliProduct = suiteProduct('liveplanner', 'LIVEPLANNER');
