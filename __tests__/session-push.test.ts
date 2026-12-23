import {
  DEFAULT_PUSH_PREFERENCES,
  PUSH_CATEGORY_LABELS,
  normalizePushPreferences,
  patchPushPreference,
  pushTokenPayload,
} from '../src/lib/push-preferences';
import {
  emptySession,
  isSessionActive,
  parseThemePreference,
  resolveColorScheme,
} from '../src/lib/session-model';

describe('sessão e preferências de push', () => {
  it('considera a sessão ativa só com token', () => {
    expect(isSessionActive(emptySession())).toBe(false);
    expect(isSessionActive({ ...emptySession(), token: 'abc' })).toBe(true);
    expect(emptySession().mode).toBeNull();
  });

  it('resolve tema automático, claro e escuro', () => {
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('nope')).toBe('system');
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
  });

  it('normaliza e atualiza preferências por categoria', () => {
    expect(normalizePushPreferences(null)).toEqual(DEFAULT_PUSH_PREFERENCES);
    expect(DEFAULT_PUSH_PREFERENCES.chat).toBe(true);
    const parsed = normalizePushPreferences({
      announcements_polls: false,
      daily_agenda: 'true',
      occurrences: 0,
      billing: true,
      chat: false,
    });
    expect(parsed.announcements_polls).toBe(false);
    expect(parsed.occurrences).toBe(false);
    expect(parsed.chat).toBe(false);
    expect(normalizePushPreferences({ billing: true }).chat).toBe(true);
    const patched = patchPushPreference(parsed, 'billing', false);
    expect(patched.billing).toBe(false);
    expect(PUSH_CATEGORY_LABELS.billing).toBe('Cobranças e mensalidades');
    expect(pushTokenPayload('ExponentPushToken[x]', 'ios')).toMatchObject({
      token: 'ExponentPushToken[x]',
      platform: 'ios',
    });
  });
});
