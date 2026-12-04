// Where a product's CLI keeps its files (blueprint "Data and persistence"): config under XDG_CONFIG_HOME, caches under
// XDG_CACHE_HOME, each defaulting under the home directory. Config is the suite's, one folder every app shares
// (credentials, config.toml, update.json); caches are each app's own, inside the suite's cache folder.

import type { CliIo } from './io';
import type { CliProduct } from './product';

export function configDir(io: CliIo, product: Pick<CliProduct, 'home'>): string {
  return `${io.env.XDG_CONFIG_HOME || `${io.homedir}/.config`}/${product.home.name}`;
}

export function cacheDir(io: CliIo, product: Pick<CliProduct, 'name' | 'home'>): string {
  return `${io.env.XDG_CACHE_HOME || `${io.homedir}/.cache`}/${product.home.name}/${product.name}`;
}
