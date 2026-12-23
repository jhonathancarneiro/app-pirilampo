export type StaffClassStudent = {
  id: string;
  name: string;
  class_id?: string | null;
  class_name?: string | null;
  photo_url?: string | null;
};

export type StaffClassRoster = {
  id: string;
  name: string;
  grade?: string | null;
  students: StaffClassStudent[];
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asId(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function asName(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function parseStudent(raw: unknown, classId: string, className: string): StaffClassStudent | null {
  const item = asRecord(raw);
  if (!item) return null;
  const id = asId(item.id) ?? asId(item.student_id);
  if (!id) return null;
  return {
    id,
    name: asName(item.full_name ?? item.name ?? item.student_name, 'Aluno'),
    class_id: classId,
    class_name: className,
    photo_url: typeof item.photo_url === 'string' ? item.photo_url : null,
  };
}

function classRows(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  for (const key of ['classes', 'items', 'data', 'results']) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  return [];
}

/** Lê GET /api/staff/classes, inclusive alunos aninhados em `students`. */
export function parseStaffClassesPayload(payload: unknown): StaffClassRoster[] {
  const parsed: StaffClassRoster[] = [];
  for (const row of classRows(payload)) {
    const item = asRecord(row);
    if (!item) continue;
    const id = asId(item.id);
    if (!id) continue;
    const name = asName(item.name, 'Turma');
    const students: StaffClassStudent[] = [];
    if (Array.isArray(item.students)) {
      for (const student of item.students) {
        const parsedStudent = parseStudent(student, id, name);
        if (parsedStudent) students.push(parsedStudent);
      }
    }
    parsed.push({
      id,
      name,
      grade: typeof item.grade === 'string' ? item.grade : null,
      students,
    });
  }
  return parsed;
}

export function studentsForClass(classes: StaffClassRoster[], classId: string | null | undefined): StaffClassStudent[] {
  if (!classId) return [];
  return classes.find((row) => row.id === classId)?.students ?? [];
}
