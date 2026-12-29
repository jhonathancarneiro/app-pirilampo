export type NeonAuthTokens = {
  jwt: string;
  cookie: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** Extrai o JWT EdDSA da resposta HTTP do Managed Better Auth. */
export function extractNeonJwt(payload: unknown, headers?: { get(name: string): string | null }): string | null {
  const headerJwt = asNonEmptyString(headers?.get('set-auth-jwt') ?? null);
  if (headerJwt) return headerJwt;

  const record = asRecord(payload);
  if (!record) return null;

  const direct = asNonEmptyString(record.token) ?? asNonEmptyString(record.access_token);
  if (direct && direct.split('.').length === 3) return direct;

  const session = asRecord(record.session);
  const sessionToken = asNonEmptyString(session?.token);
  if (sessionToken && sessionToken.split('.').length === 3) return sessionToken;

  return null;
}

export function extractSessionCookie(headers?: { get(name: string): string | null }): string | null {
  const raw = headers?.get('set-cookie') ?? headers?.get('Set-Cookie') ?? null;
  if (!raw) return null;
  const parts = raw.split(/,(?=\s*[^;=]+=)/);
  const cookies = parts
    .map((part) => part.split(';')[0]?.trim())
    .filter((part): part is string => Boolean(part));
  return cookies.length ? cookies.join('; ') : null;
}

export function neonAuthBaseUrl(raw: string | undefined = process.env.EXPO_PUBLIC_NEON_AUTH_URL): string {
  return String(raw || '').trim().replace(/\/+$/, '');
}

export function neonAuthOrigin(
  raw: string | undefined = process.env.EXPO_PUBLIC_AUTH_ORIGIN,
  apiUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): string {
  const explicit = String(raw || '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  const fallback = String(apiUrl || '').trim();
  if (!fallback) return 'https://edufinance-five.vercel.app';
  try {
    return new URL(fallback).origin;
  } catch {
    return 'https://edufinance-five.vercel.app';
  }
}
