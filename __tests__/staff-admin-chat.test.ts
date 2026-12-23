import {
  parseTeamTeachersPayload,
  staffChatFiltersForRequest,
  staffContactsPath,
  staffConversationsPath,
  staffMessageAuthorLabel,
} from '../src/lib/chat';
import { canViewAllConversations, defaultPermissionsForRole } from '../src/lib/staff-permissions';

describe('visão de conversas do admin e autor da equipe', () => {
  it('admin envia class_id e teacher_user_id nos filtros', () => {
    const filters = staffChatFiltersForRequest({
      canViewAllConversations: true,
      classId: 'turma-1',
      teacherUserId: 'prof-9',
    });
    expect(staffConversationsPath(null, filters)).toBe(
      '/api/parent-messages?class_id=turma-1&teacher_user_id=prof-9',
    );
    expect(staffContactsPath(filters)).toBe(
      '/api/parent-messages/contacts?class_id=turma-1&teacher_user_id=prof-9',
    );
  });

  it('professor não envia filtro de professor e não vê todas as conversas', () => {
    expect(canViewAllConversations(defaultPermissionsForRole('professor'), 'professor')).toBe(false);
    const filters = staffChatFiltersForRequest({
      canViewAllConversations: false,
      classId: 'turma-1',
      teacherUserId: 'prof-9',
    });
    expect(filters.teacherUserId).toBeNull();
    expect(staffConversationsPath(null, filters)).toBe('/api/parent-messages?class_id=turma-1');
    expect(staffConversationsPath()).toBe('/api/parent-messages');
  });

  it('mostra sender_staff_name e cai para Escola quando o campo falta', () => {
    expect(staffMessageAuthorLabel({ sender_staff_name: 'Prof.ª Ana' })).toBe('Prof.ª Ana');
    expect(staffMessageAuthorLabel({ sender_kind: 'school' })).toBe('Escola');
    expect(staffMessageAuthorLabel({})).toBe('Escola');
  });

  it('lê GET /api/team/teachers', () => {
    expect(
      parseTeamTeachersPayload({
        teachers: [
          { user_id: 'prof-1', name: 'Ana Souza' },
          { user_id: 'prof-2', name: 'Bruno Lima' },
        ],
      }).map((item) => item.user_id),
    ).toEqual(['prof-1', 'prof-2']);
  });
});
