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

export type StaffAttendanceRecord = {
  id?: string | null;
  record_id?: string | null;
  student_id: string;
  class_id?: string | null;
  recorded_date?: string | null;
  status: string | null;
  notes?: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asId(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/** Lê o payload `{ class_id, date, records }` de GET /api/staff/attendance. */
export function parseStaffAttendancePayload(payload: unknown): StaffAttendanceRecord[] {
  const record = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record.records)
      ? record.records
      : [];

  const parsed: StaffAttendanceRecord[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item) continue;
    const studentId = asId(item.student_id);
    if (!studentId) continue;
    const recordId = asId(item.record_id) ?? asId(item.id);
    const status = typeof item.status === 'string' && item.status.trim() ? item.status.trim() : null;
    parsed.push({
      id: recordId,
      record_id: recordId,
      student_id: studentId,
      class_id: asId(item.class_id),
      recorded_date: typeof item.recorded_date === 'string' ? item.recorded_date : typeof item.date === 'string' ? item.date : null,
      status,
      notes: typeof item.notes === 'string' ? item.notes : null,
    });
  }
  return parsed;
}

export function attendanceMarksFromRecords(
  studentIds: string[],
  records: StaffAttendanceRecord[],
): Record<string, AttendanceStatus> {
  const byStudent = new Map(records.map((row) => [row.student_id, row]));
  const marks: Record<string, AttendanceStatus> = {};
  for (const studentId of studentIds) {
    const current = byStudent.get(studentId);
    marks[studentId] = current?.status ? normalizeAttendanceStatus(current.status) : 'presente';
  }
  return marks;
}

export function attendanceRecordId(record: StaffAttendanceRecord | undefined): string | null {
  return record?.record_id ?? record?.id ?? null;
}
