import { defaultPermissionsForRole } from '../src/lib/staff-permissions';
import { firstAllowedStaffTab, staffTabVisibility, visibleStaffTabs } from '../src/lib/staff-tabs';

describe('abas do Modo Equipe por papel', () => {
  it('mostra todas as abas pedagógicas para professor', () => {
    const permissions = defaultPermissionsForRole('professor');
    expect(visibleStaffTabs(permissions)).toEqual(['chat', 'agenda', 'chamada', 'ocorrencias', 'comunicados']);
    expect(firstAllowedStaffTab(permissions)).toBe('chat');
  });

  it('oculta Chamada e Ocorrências para secretaria e mantém Chat', () => {
    const permissions = defaultPermissionsForRole('secretaria');
    expect(permissions.can_attendance).toBe(false);
    expect(permissions.can_occurrences).toBe(false);
    expect(staffTabVisibility(permissions)).toEqual({
      chat: true,
      agenda: true,
      chamada: false,
      ocorrencias: false,
      comunicados: true,
    });
    expect(visibleStaffTabs(permissions)).toEqual(['chat', 'agenda', 'comunicados']);
    expect(visibleStaffTabs(permissions)).not.toContain('chamada');
    expect(visibleStaffTabs(permissions)).not.toContain('ocorrencias');
    expect(firstAllowedStaffTab(permissions)).toBe('chat');
  });

  it('respeita permissões vindas do backend mesmo fora do padrão do papel', () => {
    const visibility = staffTabVisibility({
      can_chat: true,
      can_daily_agenda: false,
      can_attendance: false,
      can_occurrences: false,
      can_view_announcements: false,
      can_create_announcements: false,
      can_send_messages: true,
      can_receive_messages: true,
      can_view_all_conversations: false,
    });
    expect(visibility).toEqual({
      chat: true,
      agenda: false,
      chamada: false,
      ocorrencias: false,
      comunicados: false,
    });
  });
});
