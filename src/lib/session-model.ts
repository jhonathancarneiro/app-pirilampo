export type ThemePreference = 'system' | 'light' | 'dark';
export type AppMode = 'parent' | 'staff';

export type SessionSnapshot = {
  token: string | null;
  organizationId: string | null;
  studentId: string | null;
  theme: ThemePreference;
  mode: AppMode | null;
};

export const SESSION_KEYS = {
  token: 'pirilampo.session.token',
  organizationId: 'pirilampo.session.organization',
  studentId: 'pirilampo.session.student',
  theme: 'pirilampo.session.theme',
  pushToken: 'pirilampo.session.pushToken',
  mode: 'pirilampo.session.mode',
  neonCookie: 'pirilampo.session.neonCookie',
} as const;

export function emptySession(): SessionSnapshot {
  return {
    token: null,
    organizationId: null,
    studentId: null,
    theme: 'system',
    mode: null,
  };
}

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value;
  return 'system';
}

export function parseAppMode(value: string | null | undefined): AppMode | null {
  if (value === 'parent' || value === 'staff') return value;
  return null;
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
