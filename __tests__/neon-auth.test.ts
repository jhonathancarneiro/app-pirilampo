import { authProvider, isNeonAuthProvider } from '../src/lib/auth-provider';
import {
  extractNeonJwt,
  extractSessionCookie,
  neonAuthBaseUrl,
  neonAuthOrigin,
} from '../src/lib/neon-auth-http';

describe('seletor EXPO_PUBLIC_AUTH_PROVIDER', () => {
  it('usa supabase como padrão', () => {
    expect(authProvider(undefined)).toBe('supabase');
    expect(authProvider('')).toBe('supabase');
    expect(authProvider('supabase')).toBe('supabase');
    expect(isNeonAuthProvider('supabase')).toBe(false);
  });

  it('liga o Neon só quando o valor é neon', () => {
    expect(authProvider('neon')).toBe('neon');
    expect(authProvider('NEON')).toBe('neon');
    expect(authProvider('other')).toBe('supabase');
  });
});

describe('HTTP do Neon Auth no app', () => {
  it('lê o JWT do header set-auth-jwt ou de session.token', () => {
    const jwt = 'aaa.bbb.ccc';
    expect(extractNeonJwt({}, { get: (name) => (name === 'set-auth-jwt' ? jwt : null) })).toBe(jwt);
    expect(extractNeonJwt({ session: { token: jwt } })).toBe(jwt);
    expect(extractNeonJwt({ token: 'opaque-session' })).toBeNull();
  });

  it('guarda o cookie de sessão para renovar o JWT de 15 minutos', () => {
    const cookie = extractSessionCookie({
      get: (name) => (name === 'set-cookie' ? 'better-auth.session_token=abc; Path=/; HttpOnly' : null),
    });
    expect(cookie).toBe('better-auth.session_token=abc');
  });

  it('normaliza a URL pública do Auth e a origem confiável', () => {
    expect(neonAuthBaseUrl('https://example.neonauth.aws.neon.tech/neondb/auth/')).toBe(
      'https://example.neonauth.aws.neon.tech/neondb/auth',
    );
    expect(neonAuthOrigin('https://edufinance-five.vercel.app/', '')).toBe(
      'https://edufinance-five.vercel.app',
    );
  });
});
