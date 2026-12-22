import {
  SESSION_KEYS,
  emptySession,
  parseThemePreference,
  type SessionSnapshot,
  type ThemePreference,
} from '@/lib/session-model';
import { secureDelete, secureGet, secureSet } from '@/services/secure-storage';

export async function loadSession(): Promise<SessionSnapshot> {
  const [token, organizationId, studentId, theme] = await Promise.all([
    secureGet(SESSION_KEYS.token),
    secureGet(SESSION_KEYS.organizationId),
    secureGet(SESSION_KEYS.studentId),
    secureGet(SESSION_KEYS.theme),
  ]);
  return {
    token,
    organizationId,
    studentId,
    theme: parseThemePreference(theme),
  };
}

export async function saveToken(token: string): Promise<void> {
  await secureSet(SESSION_KEYS.token, token);
}

export async function saveActiveContext(organizationId: string, studentId: string): Promise<void> {
  await Promise.all([
    secureSet(SESSION_KEYS.organizationId, organizationId),
    secureSet(SESSION_KEYS.studentId, studentId),
  ]);
}

export async function saveThemePreference(theme: ThemePreference): Promise<void> {
  await secureSet(SESSION_KEYS.theme, theme);
}

export async function savePushToken(token: string): Promise<void> {
  await secureSet(SESSION_KEYS.pushToken, token);
}

export async function loadPushToken(): Promise<string | null> {
  return secureGet(SESSION_KEYS.pushToken);
}

export async function clearSession(): Promise<void> {
  await Promise.all([
    secureDelete(SESSION_KEYS.token),
    secureDelete(SESSION_KEYS.organizationId),
    secureDelete(SESSION_KEYS.studentId),
    secureDelete(SESSION_KEYS.pushToken),
  ]);
}

export { emptySession };
