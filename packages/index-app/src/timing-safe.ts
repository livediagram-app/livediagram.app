// Constant-time string comparison for keys and share secrets, kept here for the callers that import it from the
// index-app: the one implementation is the service keys' (packages/api-kit/src/service-keys.ts).
export { timingSafeEqual } from '@liveworkspace/api-kit/service-keys';
