export const PUSH_TOKEN_REGISTER_PATHS = [
  '/api/mobile/push-tokens',
  '/api/parent/push-tokens',
  '/api/parent/push-token',
] as const;

export const PUSH_TOKEN_UNREGISTER_PATHS = [
  '/api/mobile/push-tokens',
  '/api/parent/push-tokens',
] as const;

export function isIgnorablePushTokenStatus(status: number): boolean {
  return status === 404 || status === 405 || status === 403;
}
