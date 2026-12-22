export type ThemePreference = 'system' | 'light' | 'dark';

export type SessionSnapshot = {
  token: string | null;
  organizationId: string | null;
  studentId: string | null;
  theme: ThemePreference;
};

export const SESSION_KEYS = {
  token: 'pirilampo.session.token',
  organizationId: 'pirilampo.session.organization',
  studentId: 'pirilampo.session.student',
  theme: 'pirilampo.session.theme',
  pushToken: 'pirilampo.session.pushToken',
} as const;

export function emptySession(): SessionSnapshot {
  return {
    token: null,
    organizationId: null,
    studentId: null,
    theme: 'system',
  };
}

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return 'system';
}

export function resolveColorScheme(
  preference: ThemePreference,
  system: 'light' | 'dark' | null | undefined,
): 'light' | 'dark' {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'dark' ? 'dark' : 'light';
}

export function isSessionActive(session: SessionSnapshot): boolean {
  return Boolean(session.token);
}
