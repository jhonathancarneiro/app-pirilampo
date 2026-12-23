import {
  filterChatMessagesByStudent,
  filterStaffContacts,
  isGuardianChatMessage,
  parentMessageBody,
  parentMessagesPath,
  parseStaffContactsPayload,
} from '../src/lib/chat';

describe('chat do responsável', () => {
  it('alinha pelo sender_kind guardian vs school', () => {
    expect(isGuardianChatMessage({ sender_kind: 'guardian' })).toBe(true);
    expect(isGuardianChatMessage({ sender_kind: 'school' })).toBe(false);
  });

  it('usa mine como fallback quando o mock não traz sender_kind', () => {
    expect(isGuardianChatMessage({ mine: true })).toBe(true);
    expect(isGuardianChatMessage({ mine: false })).toBe(false);
  });

  it('prioriza sender_kind mesmo se mine vier diferente', () => {
    expect(isGuardianChatMessage({ sender_kind: 'school', mine: true })).toBe(false);
    expect(isGuardianChatMessage({ sender_kind: 'guardian', mine: false })).toBe(true);
  });

  it('filtra e envia mensagens com student_id', () => {
    expect(parentMessagesPath('aluno-2')).toBe('/api/parent/messages?student_id=aluno-2');
    expect(parentMessagesPath('aluno-2', true)).toBe('/api/parent/messages?student_id=aluno-2&mark_read=true');
    expect(parentMessagesPath()).toBe('/api/parent/messages');
    expect(parentMessageBody('Oi, escola', 'aluno-2')).toEqual({
      body: 'Oi, escola',
      student_id: 'aluno-2',
    });

    const rows = [
      { id: '1', student_id: 'aluno-1', sender_kind: 'guardian' },
      { id: '2', student_id: 'aluno-2', sender_kind: 'school' },
      { id: '3', sender_kind: 'school' },
    ];
    expect(filterChatMessagesByStudent(rows, 'aluno-2').map((row) => row.id)).toEqual(['2', '3']);
  });

  it('lê contatos de nova conversa e filtra por turma, aluno ou responsável', () => {
    const contacts = parseStaffContactsPayload({
      contacts: [
        {
          class_id: 'turma-1',
          class_name: 'Maternal A',
          student_id: 'aluno-1',
          student_name: 'Ana Silva',
          guardian_id: 'resp-1',
          guardian_name: 'Carla Silva',
          guardian_relationship: 'mãe',
        },
        {
          class_id: 'turma-2',
          class_name: 'Jardim B',
          student_id: 'aluno-2',
          student_name: 'Bruno Costa',
          guardian_id: 'resp-2',
          guardian_name: 'Diego Costa',
          guardian_relationship: 'pai',
        },
      ],
    });
    expect(contacts).toHaveLength(2);
    expect(filterStaffContacts(contacts, 'jardim').map((item) => item.student_id)).toEqual(['aluno-2']);
    expect(filterStaffContacts(contacts, 'carla').map((item) => item.guardian_id)).toEqual(['resp-1']);
  });
});
