export const ATTENDANCE_STATUSES = ['presente', 'falta', 'justificada'] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  presente: 'Presente',
  falta: 'Falta',
  justificada: 'Justificada',
};

export function normalizeAttendanceStatus(value: string | null | undefined): AttendanceStatus {
  const raw = (value ?? '').trim().toLowerCase();
  if (raw === 'falta' || raw === 'absent' || raw === 'ausente') return 'falta';
  if (raw === 'justificada' || raw === 'justified' || raw === 'justificado') return 'justificada';
  return 'presente';
}

export function attendanceSummary(statuses: (string | null | undefined)[]): {
  presente: number;
  falta: number;
  justificada: number;
  total: number;
} {
  const summary = { presente: 0, falta: 0, justificada: 0, total: statuses.length };
  for (const status of statuses) {
    summary[normalizeAttendanceStatus(status)] += 1;
  }
  return summary;
}

export function nextAttendanceStatus(current: string | null | undefined): AttendanceStatus {
  const status = normalizeAttendanceStatus(current);
  if (status === 'presente') return 'falta';
  if (status === 'falta') return 'justificada';
  return 'presente';
}
