import { ApiError } from '@/services/api';
import {
  extractNeonJwt,
  extractSessionCookie,
  neonAuthBaseUrl,
  neonAuthOrigin,
  type NeonAuthTokens,
} from '@/lib/neon-auth-http';
import { saveToken } from '@/services/session';
import { secureDelete, secureGet, secureSet } from '@/services/secure-storage';

const COOKIE_KEY = 'pirilampo.session.neonCookie';

export type NeonJwtRefreshResult =
  | { status: 'ok'; jwt: string }
  | { status: 'session_expired' }
  | { status: 'network_error' };

let refreshInFlight: Promise<NeonJwtRefreshResult> | null = null;

function requireAuthUrl(): string {
  const url = neonAuthBaseUrl();
  if (!url) {
    throw new ApiError(
      'Login indisponível: configure EXPO_PUBLIC_NEON_AUTH_URL.',
      503,
    );
  }
  return url;
}

function authHeaders(cookie?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Origin: neonAuthOrigin(),
  };
  if (cookie) headers.Cookie = cookie;
  return headers;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function errorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) return record.message;
    if (typeof record.error === 'string' && record.error.trim()) return record.error;
  }
  return fallback;
}

async function neonFetch(path: string, init: RequestInit): Promise<{ response: Response; payload: unknown }> {
  const response = await fetch(`${requireAuthUrl()}${path}`, init);
  const payload = await readJson(response);
  return { response, payload };
}

function isAuthFailureStatus(status: number): boolean {
  return status === 401 || status === 403;
}

function isTransientStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function isEmptySession(payload: unknown, headers?: { get(name: string): string | null }): boolean {
  if (extractNeonJwt(payload, headers)) return false;
  if (payload == null) return true;
  if (typeof payload !== 'object') return false;
  const record = payload as Record<string, unknown>;
  return record.session == null && record.user == null;
}

async function persistRefreshedJwt(jwt: string, cookie: string | null): Promise<void> {
  await saveNeonCookie(cookie);
  await saveToken(jwt);
}

async function jwtFromTokenEndpoint(cookie: string): Promise<NeonJwtRefreshResult> {
  try {
    const tokenResponse = await neonFetch('/token', {
      method: 'GET',
      headers: authHeaders(cookie),
    });
    if (!tokenResponse.response.ok) {
      if (isTransientStatus(tokenResponse.response.status)) return { status: 'network_error' };
      if (isAuthFailureStatus(tokenResponse.response.status)) return { status: 'session_expired' };
      return { status: 'session_expired' };
    }
    const jwt = extractNeonJwt(tokenResponse.payload, tokenResponse.response.headers);
    if (!jwt) return { status: 'session_expired' };
    const nextCookie = extractSessionCookie(tokenResponse.response.headers) || cookie;
    await persistRefreshedJwt(jwt, nextCookie);
    return { status: 'ok', jwt };
  } catch {
    return { status: 'network_error' };
  }
}

async function tokensFromResponse(
  response: Response,
  payload: unknown,
  previousCookie: string | null,
): Promise<NeonAuthTokens> {
  const cookie = extractSessionCookie(response.headers) || previousCookie;
  let jwt = extractNeonJwt(payload, response.headers);
  if (!jwt && cookie) {
    const session = await neonFetch('/get-session', {
      method: 'GET',
      headers: authHeaders(cookie),
    });
    jwt = extractNeonJwt(session.payload, session.response.headers);
  }
  if (!jwt) {
    const tokenResponse = await neonFetch('/token', {
      method: 'GET',
      headers: authHeaders(cookie),
    });
    jwt = extractNeonJwt(tokenResponse.payload, tokenResponse.response.headers);
  }
  if (!jwt) {
    throw new ApiError('Não foi possível iniciar a sessão.', 500);
  }
  return { jwt, cookie };
}

export async function saveNeonCookie(cookie: string | null): Promise<void> {
  if (cookie) await secureSet(COOKIE_KEY, cookie);
  else await secureDelete(COOKIE_KEY);
}

export async function loadNeonCookie(): Promise<string | null> {
  return secureGet(COOKIE_KEY);
}

export async function loginWithNeon(email: string, password: string): Promise<string> {
  const { response, payload } = await neonFetch('/sign-in/email', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new ApiError('E-mail ou senha inválidos. Confira os dados e tente de novo.', 401);
  }
  const tokens = await tokensFromResponse(response, payload, null);
  await saveNeonCookie(tokens.cookie);
  return tokens.jwt;
}

async function performNeonJwtRefresh(): Promise<NeonJwtRefreshResult> {
  const cookie = await loadNeonCookie();
  if (!cookie) return { status: 'session_expired' };
  try {
    const session = await neonFetch('/get-session', {
      method: 'GET',
      headers: authHeaders(cookie),
    });
    if (!session.response.ok) {
      if (isTransientStatus(session.response.status)) return { status: 'network_error' };
      return { status: 'session_expired' };
    }
    if (isEmptySession(session.payload, session.response.headers)) {
      return { status: 'session_expired' };
    }
    const nextCookie = extractSessionCookie(session.response.headers) || cookie;
    const jwt = extractNeonJwt(session.payload, session.response.headers);
    if (jwt) {
      await persistRefreshedJwt(jwt, nextCookie);
      return { status: 'ok', jwt };
    }
    return jwtFromTokenEndpoint(nextCookie);
  } catch {
    return { status: 'network_error' };
  }
}

/** Um único refresh em voo: chamadas simultâneas esperam a mesma Promise. */
export function refreshNeonJwtShared(): Promise<NeonJwtRefreshResult> {
  if (!refreshInFlight) {
    refreshInFlight = performNeonJwtRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function refreshNeonJwt(): Promise<string | null> {
  const result = await refreshNeonJwtShared();
  return result.status === 'ok' ? result.jwt : null;
}

export function resetNeonJwtRefreshForTests(): void {
  refreshInFlight = null;
}

export async function logoutNeon(): Promise<void> {
  const cookie = await loadNeonCookie();
  try {
    if (cookie) {
      await neonFetch('/sign-out', {
        method: 'POST',
        headers: authHeaders(cookie),
        body: JSON.stringify({}),
      });
    }
  } catch {
    // o logout local segue mesmo se o Auth estiver indisponível
  }
  await saveNeonCookie(null);
}

export async function requestNeonPasswordReset(email: string): Promise<void> {
  const redirectTo = `${neonAuthOrigin()}/reset-password`;
  const { response, payload } = await neonFetch('/request-password-reset', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ email, redirectTo }),
  });
  if (!response.ok) {
    throw new ApiError(errorMessage(payload, 'Não foi possível enviar o e-mail de redefinição.'), response.status);
  }
}
