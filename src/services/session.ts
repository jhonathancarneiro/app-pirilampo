import {
  SESSION_KEYS,
  emptySession,
  parseAppMode,
  parseThemePreference,
  type AppMode,
  type SessionSnapshot,
  type ThemePreference,
} from '@/lib/session-model';
import { secureDelete, secureGet, secureSet } from '@/services/secure-storage';

export async function loadSession(): Promise<SessionSnapshot> {
  const [token, organizationId, studentId, theme, mode] = await Promise.all([
    secureGet(SESSION_KEYS.token),
    secureGet(SESSION_KEYS.organizationId),
    secureGet(SESSION_KEYS.studentId),
    secureGet(SESSION_KEYS.theme),
    secureGet(SESSION_KEYS.mode),
  ]);
  return {
    token,
    organizationId,
    studentId,
    theme: parseThemePreference(theme),
    mode: parseAppMode(mode),
  };
}

export async function saveToken(token: string): Promise<void> {
  await secureSet(SESSION_KEYS.token, token);
}

export async function saveActiveContext(
  organizationId: string,
  studentId?: string | null,
  mode?: AppMode | null,
): Promise<void> {
  const writes = [secureSet(SESSION_KEYS.organizationId, organizationId)];
  if (studentId) writes.push(secureSet(SESSION_KEYS.studentId, studentId));
  if (mode) writes.push(secureSet(SESSION_KEYS.mode, mode));
  await Promise.all(writes);
}

export async function saveAppMode(mode: AppMode): Promise<void> {
  await secureSet(SESSION_KEYS.mode, mode);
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
    secureDelete(SESSION_KEYS.mode),
    secureDelete(SESSION_KEYS.neonCookie),
  ]);
}

export { emptySession };
