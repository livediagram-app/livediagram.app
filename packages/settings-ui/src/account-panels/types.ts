// What the account panels read from the accounts API's account routes (liveworkspace/apps/accounts src/account-api.ts).

/** One API token (`GET /tokens`); the secret comes once, when it is made. */
export interface ApiToken {
  id: string;
  name: string;
  readOnly: boolean;
  createdAt: number;
  lastUsedAt: number | null;
  expiresAt: number;
}
