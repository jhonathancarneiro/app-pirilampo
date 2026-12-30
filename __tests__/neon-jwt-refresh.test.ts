import {
  msUntilNeonJwtRefresh,
  NEON_JWT_REFRESH_MARGIN_MS,
  readJwtExpSeconds,
  scheduleNeonJwtRefresh,
} from '../src/lib/neon-jwt';
import {
  apiRequest,
  resetApiAuthForTests,
  setApiSession,
  setNeonSessionExpiredListener,
} from '../src/services/api';
import {
  refreshNeonJwtShared,
  resetNeonJwtRefreshForTests,
  saveNeonCookie,
} from '../src/services/neon-auth';

jest.mock('../src/services/secure-storage', () => {
  const memory = new Map<string, string>();
  return {
    secureGet: async (key: string) => memory.get(key) ?? null,
    secureSet: async (key: string, value: string) => {
      memory.set(key, value);
    },
    secureDelete: async (key: string) => {
      memory.delete(key);
    },
  };
});

const API_URL = 'https://api.pirilampo.test';
const AUTH_URL = 'https://auth.pirilampo.test/neondb/auth';

function encodeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'EdDSA', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  const body = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `${header}.${body}.sig`;
}

function jsonResponse(status: number, body: unknown, headers?: Record<string, string>): Response {
  return new Response(body === undefined ? '' : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(headers ?? {}) },
  });
}

describe('agendamento do refresh pelo exp do JWT', () => {
  it('lê o exp e agenda a renovação com 1 minuto de margem', () => {
    const nowMs = 1_700_000_000_000;
    const exp = Math.floor(nowMs / 1000) + 15 * 60;
    const token = encodeJwt({ exp, sub: 'user-1' });
    expect(readJwtExpSeconds(token)).toBe(exp);
    expect(msUntilNeonJwtRefresh(token, nowMs)).toBe(15 * 60_000 - NEON_JWT_REFRESH_MARGIN_MS);
  });

  it('dispara o refresh quando o timer do exp chega', () => {
    jest.useFakeTimers();
    const nowMs = 1_700_000_000_000;
    const exp = Math.floor(nowMs / 1000) + 15 * 60;
    const token = encodeJwt({ exp });
    const refresh = jest.fn();
    const cancel = scheduleNeonJwtRefresh({ token, refresh, nowMs });

    jest.advanceTimersByTime(15 * 60_000 - NEON_JWT_REFRESH_MARGIN_MS - 1);
    expect(refresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    cancel();
    jest.useRealTimers();
  });
});

describe('refresh do JWT Neon nas requisições da API', () => {
  const originalFetch = globalThis.fetch;
  const originalProvider = process.env.EXPO_PUBLIC_AUTH_PROVIDER;
  const originalApi = process.env.EXPO_PUBLIC_API_URL;
  const originalAuth = process.env.EXPO_PUBLIC_NEON_AUTH_URL;

  let getSessionCalls = 0;
  let tokenCalls = 0;
  let apiCalls = 0;
  let apiAuthHeaders: string[] = [];

  beforeEach(async () => {
    resetApiAuthForTests();
    resetNeonJwtRefreshForTests();
    getSessionCalls = 0;
    tokenCalls = 0;
    apiCalls = 0;
    apiAuthHeaders = [];
    process.env.EXPO_PUBLIC_API_URL = API_URL;
    process.env.EXPO_PUBLIC_NEON_AUTH_URL = AUTH_URL;
    process.env.EXPO_PUBLIC_AUTH_PROVIDER = 'neon';
    await saveNeonCookie('better-auth.session_token=sess');
    setApiSession(encodeJwt({ exp: Math.floor(Date.now() / 1000) - 10 }), null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.EXPO_PUBLIC_AUTH_PROVIDER = originalProvider;
    process.env.EXPO_PUBLIC_API_URL = originalApi;
    process.env.EXPO_PUBLIC_NEON_AUTH_URL = originalAuth;
    setNeonSessionExpiredListener(null);
    jest.useRealTimers();
  });

  function mockAuthAndApi(options: {
    apiStatuses: number[];
    session?: 'ok' | 'expired' | 'network';
    refreshDelayMs?: number;
  }) {
    const freshJwt = encodeJwt({ exp: Math.floor(Date.now() / 1000) + 15 * 60, sub: 'user-1' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith(`${AUTH_URL}/get-session`)) {
        getSessionCalls += 1;
        if (options.refreshDelayMs) {
          await new Promise((resolve) => setTimeout(resolve, options.refreshDelayMs));
        }
        if (options.session === 'network') {
          throw new TypeError('Network request failed');
        }
        if (options.session === 'expired') {
          return jsonResponse(401, { message: 'session expired' });
        }
        return jsonResponse(
          200,
          { session: { token: 'opaque' }, user: { id: 'user-1' } },
          { 'set-auth-jwt': freshJwt },
        );
      }
      if (url.startsWith(`${AUTH_URL}/token`)) {
        tokenCalls += 1;
        return jsonResponse(200, { token: freshJwt });
      }
      if (url.startsWith(API_URL)) {
        const status = options.apiStatuses[Math.min(apiCalls, options.apiStatuses.length - 1)] ?? 200;
        apiCalls += 1;
        const headers = init?.headers as Record<string, string> | undefined;
        apiAuthHeaders.push(headers?.Authorization ?? '');
        if (status === 401) return jsonResponse(401, { error: 'unauthorized' });
        return jsonResponse(200, { ok: true, authorization: headers?.Authorization ?? null });
      }
      throw new Error(`URL inesperada: ${url}`);
    }) as typeof fetch;
    return freshJwt;
  }

  it('renova o token no 401 e repete a requisição uma única vez', async () => {
    const freshJwt = mockAuthAndApi({ apiStatuses: [401, 200], session: 'ok' });
    const payload = await apiRequest<{ ok: boolean; authorization: string | null }>('/api/mobile/me');
    expect(payload.ok).toBe(true);
    expect(payload.authorization).toBe(`Bearer ${freshJwt}`);
    expect(apiCalls).toBe(2);
    expect(getSessionCalls).toBe(1);
  });

  it('não entra em loop quando o 401 se repete depois do refresh', async () => {
    mockAuthAndApi({ apiStatuses: [401, 401], session: 'ok' });
    await expect(apiRequest('/api/mobile/me')).rejects.toMatchObject({ status: 401 });
    expect(apiCalls).toBe(2);
    expect(getSessionCalls).toBe(1);
  });

  it('requisições simultâneas compartilham um único refresh', async () => {
    mockAuthAndApi({ apiStatuses: [401, 401, 200, 200], session: 'ok', refreshDelayMs: 40 });
    const [first, second] = await Promise.all([
      apiRequest<{ ok: boolean }>('/api/parent/announcements'),
      apiRequest<{ ok: boolean }>('/api/parent/unread-counts'),
    ]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(getSessionCalls).toBe(1);
    expect(apiCalls).toBe(4);
  });

  it('desloga quando o refresh falha porque a sessão acabou', async () => {
    mockAuthAndApi({ apiStatuses: [401], session: 'expired' });
    const expired = jest.fn();
    setNeonSessionExpiredListener(expired);
    await expect(apiRequest('/api/mobile/me')).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledTimes(1);
    expect(apiCalls).toBe(1);
    expect(getSessionCalls).toBe(1);
  });

  it('não desloga quando o refresh falha por erro de rede', async () => {
    mockAuthAndApi({ apiStatuses: [401], session: 'network' });
    const expired = jest.fn();
    setNeonSessionExpiredListener(expired);
    await expect(apiRequest('/api/mobile/me')).rejects.toMatchObject({ status: 401 });
    expect(expired).not.toHaveBeenCalled();
    expect(apiCalls).toBe(1);
    const result = await refreshNeonJwtShared();
    expect(result.status).toBe('network_error');
  });

  it('não altera o modo supabase: 401 não renova nem repete', async () => {
    process.env.EXPO_PUBLIC_AUTH_PROVIDER = 'supabase';
    mockAuthAndApi({ apiStatuses: [401], session: 'ok' });
    await expect(apiRequest('/api/mobile/me')).rejects.toMatchObject({ status: 401 });
    expect(apiCalls).toBe(1);
    expect(getSessionCalls).toBe(0);
    expect(tokenCalls).toBe(0);
  });
});
