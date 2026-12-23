import {
  formatAccessWindowLabel,
  parseStaffAccessWindow,
  weekdayLabel,
  type StaffAccessWindow,
} from '@/lib/staff-access';
import {
  canViewAllConversations,
  isStaffAdminRole,
  staffRoleLabel,
  type StaffPermissions,
} from '@/lib/staff-permissions';

export const TEAM_ACCESS_PRIVACY_NOTICE =
  'A escola (owner e administradores) pode ler todas as conversas entre a equipe e os responsáveis.';

export const TEAM_ACCESS_NO_WINDOWS_HINT = 'Sem faixas = acesso a qualquer hora';

export const TEAM_ACCESS_ALWAYS_ALLOWED = 'Sempre liberado';

export const TEAM_ACCESS_UNAVAILABLE_MESSAGE =
  'A configuração de horários ainda não está disponível neste servidor. Tente de novo mais tarde.';

export const WEEKDAY_ORDER_MON_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;

export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5] as const;

export type TeamMemberAccess = {
  user_id: string;
  name: string;
  role: string;
  exempt: boolean;
  can_access_system: boolean;
  can_receive_messages: boolean;
  can_send_messages: boolean;
  windows: StaffAccessWindow[];
};

export type TeamMemberAccessUpdate = {
  can_access_system: boolean;
  can_receive_messages: boolean;
  can_send_messages: boolean;
  windows: StaffAccessWindow[];
};

export type TeamMembersAccessResult =
  | { available: true; members: TeamMemberAccess[] }
  | { available: false; members: [] };

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

export function canManageTeamAccess(
  permissions: StaffPermissions | null | undefined,
  role?: string | null,
): boolean {
  return canViewAllConversations(permissions, role);
}

export function isTeamMemberAccessEditable(member: Pick<TeamMemberAccess, 'exempt' | 'role'> | null | undefined): boolean {
  if (!member) return false;
  if (member.exempt) return false;
  if (isStaffAdminRole(member.role)) return false;
  return true;
}

export function parseTeamMembersAccessPayload(payload: unknown): TeamMemberAccess[] {
  const record = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record.members)
      ? record.members
      : [];

  const parsed: TeamMemberAccess[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item) continue;
    const userId = asText(item.user_id) ?? asText(item.id);
    if (!userId) continue;
    const role = asText(item.role) ?? 'professor';
    const windows = Array.isArray(item.windows)
      ? item.windows.map(parseStaffAccessWindow).filter((window): window is StaffAccessWindow => Boolean(window))
      : [];
    parsed.push({
      user_id: userId,
      name: asText(item.name) ?? asText(item.full_name) ?? 'Membro da equipe',
      role,
      exempt: asBoolean(item.exempt, isStaffAdminRole(role)),
      can_access_system: asBoolean(item.can_access_system, true),
      can_receive_messages: asBoolean(item.can_receive_messages, true),
      can_send_messages: asBoolean(item.can_send_messages, true),
      windows: sortAccessWindows(windows),
    });
  }
  return parsed;
}

export function teamMemberAccessPath(userId: string): string {
  return `/api/team/members/${encodeURIComponent(userId)}/access`;
}

export function buildTeamMemberAccessPayload(input: TeamMemberAccessUpdate): TeamMemberAccessUpdate {
  return {
    can_access_system: Boolean(input.can_access_system),
    can_receive_messages: Boolean(input.can_receive_messages),
    can_send_messages: Boolean(input.can_send_messages),
    windows: sortAccessWindows(input.windows).map((window) => ({
      weekday: window.weekday,
      start: window.start,
      end: window.end,
    })),
  };
}

export function timeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

export function formatTimeHHMM(hour: number, minute: number): string {
  const safeHour = Math.min(23, Math.max(0, hour));
  const safeMinute = Math.min(59, Math.max(0, minute));
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
}

export function sortAccessWindows(windows: StaffAccessWindow[]): StaffAccessWindow[] {
  return [...windows].sort((left, right) => {
    if (left.weekday !== right.weekday) return left.weekday - right.weekday;
    if (left.start !== right.start) return left.start.localeCompare(right.start);
    return left.end.localeCompare(right.end);
  });
}

export function windowsForWeekday(windows: StaffAccessWindow[], weekday: number): StaffAccessWindow[] {
  return sortAccessWindows(windows.filter((window) => window.weekday === weekday));
}

export function validateAccessWindows(windows: StaffAccessWindow[]): string | null {
  for (const window of windows) {
    if (!Number.isInteger(window.weekday) || window.weekday < 0 || window.weekday > 6) {
      return 'Dia da semana inválido.';
    }
    const start = timeToMinutes(window.start);
    const end = timeToMinutes(window.end);
    if (start == null || end == null) {
      return 'Use horários no formato HH:MM.';
    }
    if (start >= end) {
      return 'O início precisa ser antes do fim, sem cruzar a meia-noite.';
    }
  }

  for (const weekday of WEEKDAY_ORDER_MON_FIRST) {
    const dayWindows = windowsForWeekday(windows, weekday);
    for (let index = 0; index < dayWindows.length; index += 1) {
      const current = dayWindows[index]!;
      const currentStart = timeToMinutes(current.start)!;
      const currentEnd = timeToMinutes(current.end)!;
      for (let nextIndex = index + 1; nextIndex < dayWindows.length; nextIndex += 1) {
        const next = dayWindows[nextIndex]!;
        const nextStart = timeToMinutes(next.start)!;
        const nextEnd = timeToMinutes(next.end)!;
        if (currentStart < nextEnd && nextStart < currentEnd) {
          return `Há faixas sobrepostas em ${weekdayLabel(weekday)}.`;
        }
      }
    }
  }

  return null;
}

export function copyWindowsToWeekdays(
  windows: StaffAccessWindow[],
  sourceWeekday: number,
  targetWeekdays: readonly number[] = WEEKDAYS_MON_FRI,
): StaffAccessWindow[] {
  const source = windowsForWeekday(windows, sourceWeekday);
  const targets = new Set(targetWeekdays);
  const kept = windows.filter((window) => !targets.has(window.weekday));
  const copied = targetWeekdays.flatMap((weekday) =>
    source.map((window) => ({
      weekday,
      start: window.start,
      end: window.end,
    })),
  );
  return sortAccessWindows([...kept, ...copied]);
}

export function summarizeMemberAccess(member: TeamMemberAccess): string {
  if (!isTeamMemberAccessEditable(member)) return TEAM_ACCESS_ALWAYS_ALLOWED;
  if (!member.can_access_system) return 'Acesso desativado';
  if (member.windows.length === 0) return TEAM_ACCESS_NO_WINDOWS_HINT;
  return member.windows.map(formatAccessWindowLabel).join(' · ');
}

export function teamMemberRoleLabel(role: string | null | undefined): string {
  return staffRoleLabel(role);
}

export function defaultNewWindow(weekday: number): StaffAccessWindow {
  return { weekday, start: '07:00', end: '12:00' };
}
