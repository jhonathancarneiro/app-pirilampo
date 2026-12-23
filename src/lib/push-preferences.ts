export const PUSH_CATEGORIES = [
  'announcements_polls',
  'daily_agenda',
  'occurrences',
  'billing',
  'chat',
] as const;

export type PushCategory = (typeof PUSH_CATEGORIES)[number];

export type PushPreferences = Record<PushCategory, boolean>;

export const DEFAULT_PUSH_PREFERENCES: PushPreferences = {
  announcements_polls: true,
  daily_agenda: true,
  occurrences: true,
  billing: true,
  chat: true,
};

export const PUSH_CATEGORY_LABELS: Record<PushCategory, string> = {
  announcements_polls: 'Comunicados e enquetes',
  daily_agenda: 'Agenda diária',
  occurrences: 'Ocorrências pedagógicas',
  billing: 'Cobranças e mensalidades',
  chat: 'Mensagens do chat',
};

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

export function normalizePushPreferences(input: unknown): PushPreferences {
  const source =
    input && typeof input === 'object'
      ? ((input as { preferences?: unknown }).preferences ?? input)
      : {};
  const record = source && typeof source === 'object' ? (source as Record<string, unknown>) : {};

  return {
    announcements_polls: asBoolean(
      record.announcements_polls ?? record.announcements ?? record.comunicados,
      DEFAULT_PUSH_PREFERENCES.announcements_polls,
    ),
    daily_agenda: asBoolean(
      record.daily_agenda ?? record.agenda,
      DEFAULT_PUSH_PREFERENCES.daily_agenda,
    ),
    occurrences: asBoolean(
      record.occurrences ?? record.ocorrencias,
      DEFAULT_PUSH_PREFERENCES.occurrences,
    ),
    billing: asBoolean(
      record.billing ?? record.cobrancas,
      DEFAULT_PUSH_PREFERENCES.billing,
    ),
    chat: asBoolean(
      record.chat ?? record.messages ?? record.mensagens,
      DEFAULT_PUSH_PREFERENCES.chat,
    ),
  };
}

export function patchPushPreference(
  current: PushPreferences,
  category: PushCategory,
  enabled: boolean,
): PushPreferences {
  return { ...current, [category]: enabled };
}

export function pushTokenPayload(token: string, platform: string) {
  return {
    token,
    expo_push_token: token,
    platform,
  };
}
