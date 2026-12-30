/** Margem padrão: renovar o JWT do Neon Auth 1 minuto antes do `exp`. */
export const NEON_JWT_REFRESH_MARGIN_MS = 60_000;

/** Sem `exp` legível, tenta de novo perto dos 15 minutos documentados. */
export const NEON_JWT_FALLBACK_REFRESH_MS = 14 * 60_000;

/** Depois de falha de rede no refresh agendado, tenta de novo sem deslogar. */
export const NEON_JWT_NETWORK_RETRY_MS = 30_000;

function decodeBase64Url(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    return atob(padded);
  }
  throw new Error('Base64 indisponível neste ambiente.');
}

/** Lê o `exp` (segundos Unix) do payload JWT, sem verificar a assinatura. */
export function readJwtExpSeconds(token: string): number | null {
  const parts = token.split('.');
  const payloadPart = parts[1];
  if (parts.length < 2 || !payloadPart) return null;
  try {
    const payload = JSON.parse(decodeBase64Url(payloadPart)) as { exp?: unknown };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp : null;
  } catch {
    return null;
  }
}

/** Milissegundos até renovar: `exp` menos a margem. Zero se já estiver na janela. */
export function msUntilNeonJwtRefresh(
  token: string,
  nowMs: number = Date.now(),
  marginMs: number = NEON_JWT_REFRESH_MARGIN_MS,
): number {
  const expSeconds = readJwtExpSeconds(token);
  if (expSeconds == null) return NEON_JWT_FALLBACK_REFRESH_MS;
  return Math.max(0, expSeconds * 1000 - marginMs - nowMs);
}

export function scheduleNeonJwtRefresh(input: {
  token: string;
  refresh: () => void | Promise<void>;
  nowMs?: number;
  marginMs?: number;
  setTimeoutFn?: typeof setTimeout;
  clearTimeoutFn?: typeof clearTimeout;
}): () => void {
  const delay = msUntilNeonJwtRefresh(input.token, input.nowMs ?? Date.now(), input.marginMs);
  const schedule = input.setTimeoutFn ?? setTimeout;
  const cancel = input.clearTimeoutFn ?? clearTimeout;
  const timer = schedule(() => {
    void input.refresh();
  }, delay);
  return () => cancel(timer);
}
