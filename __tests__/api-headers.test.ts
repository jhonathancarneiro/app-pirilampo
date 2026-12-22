import { apiBaseUrl, buildApiHeaders } from '../src/lib/api-headers';

describe('cliente API e headers multi-escola', () => {
  it('envia Bearer e x-organization-id quando há escola ativa', () => {
    const headers = buildApiHeaders({
      token: 'tok_123',
      organizationId: 'org_abc',
    });
    expect(headers.Authorization).toBe('Bearer tok_123');
    expect(headers['x-organization-id']).toBe('org_abc');
    expect(headers['X-Organization-Id']).toBe('org_abc');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('omite organização e token quando ainda não há sessão', () => {
    const headers = buildApiHeaders();
    expect(headers.Authorization).toBeUndefined();
    expect(headers['x-organization-id']).toBeUndefined();
  });

  it('normaliza a URL base pública', () => {
    expect(apiBaseUrl('https://edufinance-five.vercel.app/')).toBe('https://edufinance-five.vercel.app');
    expect(apiBaseUrl('')).toBe('https://edufinance-five.vercel.app');
  });
});
