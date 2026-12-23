import {
  attendanceMarksFromRecords,
  attendanceRecordId,
  parseStaffAttendancePayload,
} from '../src/lib/attendance';

describe('chamada da equipe', () => {
  it('lê records e record_id e preserva faltas e justificadas', () => {
    const payload = {
      class_id: 'turma-1',
      date: '2026-12-23',
      records: [
        { student_id: 'aluno-1', status: 'present', record_id: 'rec-1' },
        { student_id: 'aluno-2', status: 'absent', record_id: 'rec-2' },
        { student_id: 'aluno-3', status: 'justified', record_id: 'rec-3' },
      ],
    };

    const records = parseStaffAttendancePayload(payload);
    expect(records).toEqual([
      expect.objectContaining({ student_id: 'aluno-1', status: 'present', record_id: 'rec-1', id: 'rec-1' }),
      expect.objectContaining({ student_id: 'aluno-2', status: 'absent', record_id: 'rec-2', id: 'rec-2' }),
      expect.objectContaining({ student_id: 'aluno-3', status: 'justified', record_id: 'rec-3', id: 'rec-3' }),
    ]);

    const marks = attendanceMarksFromRecords(['aluno-1', 'aluno-2', 'aluno-3'], records);
    expect(marks).toEqual({
      'aluno-1': 'presente',
      'aluno-2': 'falta',
      'aluno-3': 'justificada',
    });
    expect(attendanceRecordId(records[1])).toBe('rec-2');
    expect(attendanceRecordId(records[2])).toBe('rec-3');
  });

  it('não trata o payload como lista vazia quando a chave é records', () => {
    const records = parseStaffAttendancePayload({
      class_id: 'turma-1',
      date: '2026-12-23',
      records: [{ student_id: 'aluno-2', status: 'falta', record_id: 'rec-2' }],
    });
    expect(records).toHaveLength(1);
    expect(attendanceMarksFromRecords(['aluno-2'], records)['aluno-2']).toBe('falta');
  });
});
