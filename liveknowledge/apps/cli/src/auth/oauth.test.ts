import { DEVICE_CODE_GRANT } from '@liveknowledge/api-schema';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { describeOAuth } from '@liveworkspace/cli-kit/testing/suites/oauth';
import { run } from '../main';
import { PRODUCT } from '../product';
import { fakeIo } from '../testing/fake-io';
import { LOGIN_TIMEOUT_MS } from './oauth';

// `auth login` in the browser and by device code (docs/specs/015-api/cli.md "Authentication"): the suite every
// product CLI runs, over this CLI.
describeOAuth({
  product: PRODUCT,
  item: 'document',
  fakeIo,
  run,
  // The one CLI signs in as its own client, whichever app runs the sign-in.
  oauth: { LOGIN_TIMEOUT_MS, CLI_CLIENT_ID: SUITE.clientId, DEVICE_CODE_GRANT },
});
