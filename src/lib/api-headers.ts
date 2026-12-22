export type HeaderInput = {
  token?: string | null;
  organizationId?: string | null;
  json?: boolean;
};

/** Headers multi-escola: Bearer + x-organization-id quando houver escola ativa. */
export function buildApiHeaders(input: HeaderInput = {}): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (input.json !== false) {
    headers['Content-Type'] = 'application/json';
  }
  if (input.token) {
    headers.Authorization = `Bearer ${input.token}`;
  }
  if (input.organizationId) {
    headers['x-organization-id'] = input.organizationId;
    headers['X-Organization-Id'] = input.organizationId;
  }
  return headers;
}

export function apiBaseUrl(raw: string | undefined | null): string {
  const value = (raw ?? '').trim().replace(/\/+$/, '');
  return value || 'https://edufinance-five.vercel.app';
}
