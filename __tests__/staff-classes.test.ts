import { parseStaffClassesPayload, studentsForClass } from '../src/lib/staff-classes';

describe('turmas da equipe', () => {
  it('lê alunos aninhados em GET /api/staff/classes', () => {
    const classes = parseStaffClassesPayload([
      {
        id: 'turma-1',
        name: 'Maternal A',
        grade: 'Maternal',
        students: [
          { id: 'aluno-1', full_name: 'Ana Silva' },
          { id: 'aluno-2', full_name: 'Bruno Costa' },
        ],
      },
    ]);

    expect(classes).toHaveLength(1);
    expect(studentsForClass(classes, 'turma-1').map((student) => student.name)).toEqual(['Ana Silva', 'Bruno Costa']);
  });
});
