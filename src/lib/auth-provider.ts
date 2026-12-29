export type AuthProviderName = 'supabase' | 'neon';

export function authProvider(
  raw: string | undefined = process.env.EXPO_PUBLIC_AUTH_PROVIDER,
): AuthProviderName {
  const value = String(raw || 'supabase').trim().toLowerCase();
  return value === 'neon' ? 'neon' : 'supabase';
}

export function isNeonAuthProvider(
  raw: string | undefined = process.env.EXPO_PUBLIC_AUTH_PROVIDER,
): boolean {
  return authProvider(raw) === 'neon';
}
