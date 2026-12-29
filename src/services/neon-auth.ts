import { ApiError } from '@/services/api';
import {
  extractNeonJwt,
  extractSessionCookie,
  neonAuthBaseUrl,
  neonAuthOrigin,
  type NeonAuthTokens,
} from '@/lib/neon-auth-http';
import { secureDelete, secureGet, secureSet } from '@/services/secure-storage';

const COOKIE_KEY = 'pirilampo.session.neonCookie';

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

export async function refreshNeonJwt(): Promise<string | null> {
  const cookie = await loadNeonCookie();
  if (!cookie) return null;
  try {
    const session = await neonFetch('/get-session', {
      method: 'GET',
      headers: authHeaders(cookie),
    });
    if (!session.response.ok) return null;
    const tokens = await tokensFromResponse(session.response, session.payload, cookie);
    await saveNeonCookie(tokens.cookie);
    return tokens.jwt;
  } catch {
    return null;
  }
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
