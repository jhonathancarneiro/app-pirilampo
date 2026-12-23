export const ACCESS_TIME_ZONE = 'America/Sao_Paulo';

export const ACCESS_DISABLED_MESSAGE =
  'Seu acesso está desativado. Fale com a direção da escola.';

export const OUTSIDE_ACCESS_TITLE = 'Fora do seu horário de acesso';

export const STAFF_ACCESS_ERROR_CODES = [
  'outside_access_window',
  'access_disabled',
  'messaging_send_disabled',
] as const;

export type StaffAccessErrorCode = (typeof STAFF_ACCESS_ERROR_CODES)[number];

export type StaffAccessWindow = {
  weekday: number;
  start: string;
  end: string;
};

export type StaffAccess = {
  restricted: boolean;
  allowed_now: boolean;
  next_window_start: string | null;
  disabled: boolean;
  windows: StaffAccessWindow[];
};

export type StaffAccessBlock = {
  kind: 'outside' | 'disabled';
  next_window_start: string | null;
  windows: StaffAccessWindow[];
};

export type StaffAccessApiErrorLike = {
  status?: number;
  code?: string | null;
  message?: string;
  nextWindowStart?: string | null;
};

const WEEKDAY_LABELS = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
] as const;

const UNRESTRICTED_ACCESS: StaffAccess = {
  restricted: false,
  allowed_now: true,
  next_window_start: null,
  disabled: false,
  windows: [],
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

function asTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
}

function asWeekday(value: unknown): number | null {
  const weekday = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return null;
  return weekday;
}

function asIso(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function parseStaffAccessWindow(raw: unknown): StaffAccessWindow | null {
  const record = asRecord(raw);
  if (!record) return null;
  const weekday = asWeekday(record.weekday);
  const start = asTime(record.start ?? record.start_time);
  const end = asTime(record.end ?? record.end_time);
  if (weekday == null || !start || !end) return null;
  return { weekday, start, end };
}

/** Backend antigo sem `access` = liberado. A decisão de `allowed_now` vem só do servidor. */
export function normalizeStaffAccess(raw: unknown): StaffAccess {
  const record = asRecord(raw);
  if (!record) return { ...UNRESTRICTED_ACCESS, windows: [] };

  const windows = Array.isArray(record.windows)
    ? record.windows.map(parseStaffAccessWindow).filter((item): item is StaffAccessWindow => Boolean(item))
    : [];

  return {
    restricted: asBoolean(record.restricted, windows.length > 0),
    allowed_now: asBoolean(record.allowed_now, true),
    next_window_start: asIso(record.next_window_start),
    disabled: asBoolean(record.disabled, false),
    windows,
  };
}

export function isStaffAccessExemptRole(role: string | null | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

export function staffAccessErrorCode(
  error: StaffAccessApiErrorLike | null | undefined,
): StaffAccessErrorCode | null {
  const raw = error?.code ?? error?.message ?? null;
  if (raw === 'outside_access_window' || raw === 'access_disabled' || raw === 'messaging_send_disabled') {
    return raw;
  }
  return null;
}

export function isStaffAccessBlockError(error: StaffAccessApiErrorLike | null | undefined): boolean {
  const code = staffAccessErrorCode(error);
  return code === 'outside_access_window' || code === 'access_disabled';
}

export function isMessagingSendDisabledError(error: StaffAccessApiErrorLike | null | undefined): boolean {
  return staffAccessErrorCode(error) === 'messaging_send_disabled';
}

/**
 * Bloqueio do Modo Equipe. Owner/admin entram normal.
 * Sem `access` no /me (backend antigo) = liberado.
 * Nunca usa o relógio do aparelho para decidir `allowed_now`.
 */
export function resolveStaffAccessBlock(input: {
  role?: string | null;
  access?: StaffAccess | null;
  apiError?: StaffAccessApiErrorLike | null;
}): StaffAccessBlock | null {
  if (isStaffAccessExemptRole(input.role)) return null;

  const apiCode = staffAccessErrorCode(input.apiError);
  if (apiCode === 'access_disabled') {
    return {
      kind: 'disabled',
      next_window_start: null,
      windows: input.access?.windows ?? [],
    };
  }
  if (apiCode === 'outside_access_window') {
    return {
      kind: 'outside',
      next_window_start: input.apiError?.nextWindowStart ?? input.access?.next_window_start ?? null,
      windows: input.access?.windows ?? [],
    };
  }

  const access = input.access;
  if (!access) return null;
  if (access.disabled) {
    return { kind: 'disabled', next_window_start: null, windows: access.windows };
  }
  if (access.allowed_now === false) {
    return {
      kind: 'outside',
      next_window_start: access.next_window_start,
      windows: access.windows,
    };
  }
  return null;
}

function partValue(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

/** Formata o próximo horário no fuso America/Sao_Paulo, em pt-BR. */
export function formatNextAccessLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  const weekday = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    timeZone: ACCESS_TIME_ZONE,
  })
    .format(date)
    .replace(/-feira$/i, '');

  const dayParts = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    timeZone: ACCESS_TIME_ZONE,
  }).formatToParts(date);
  const day = partValue(dayParts, 'day').padStart(2, '0');
  const month = partValue(dayParts, 'month').padStart(2, '0');

  const timeParts = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ACCESS_TIME_ZONE,
  }).formatToParts(date);
  const hour = partValue(timeParts, 'hour').padStart(2, '0');
  const minute = partValue(timeParts, 'minute').padStart(2, '0');

  return `Seu próximo acesso: ${weekday}, ${day}/${month} às ${hour}:${minute}`;
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? `dia ${weekday}`;
}

export function formatAccessWindowLabel(window: StaffAccessWindow): string {
  const day = weekdayLabel(window.weekday);
  const capitalized = day.charAt(0).toUpperCase() + day.slice(1);
  return `${capitalized} · ${window.start}–${window.end}`;
}

export function staffAccessBlockTitle(block: StaffAccessBlock | null | undefined): string {
  if (block?.kind === 'disabled') return ACCESS_DISABLED_MESSAGE;
  return OUTSIDE_ACCESS_TITLE;
}
