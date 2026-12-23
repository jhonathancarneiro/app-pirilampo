import {
  canManageTeamAccess,
  defaultPermissionsForRole,
} from '../src/lib/staff-permissions';
import {
  TEAM_ACCESS_ALWAYS_ALLOWED,
  buildTeamMemberAccessPayload,
  canManageTeamAccess as canManageFromTeamAccess,
  copyWindowsToWeekdays,
  isTeamMemberAccessEditable,
  parseTeamMembersAccessPayload,
  summarizeMemberAccess,
  teamMemberAccessPath,
  validateAccessWindows,
} from '../src/lib/team-access';

describe('configuração de equipe e horários', () => {
  it('mostra a tela só para owner/admin ou can_view_all_conversations', () => {
    expect(canManageTeamAccess(defaultPermissionsForRole('owner'), 'owner')).toBe(true);
    expect(canManageTeamAccess(defaultPermissionsForRole('admin'), 'admin')).toBe(true);
    expect(canManageFromTeamAccess(defaultPermissionsForRole('professor'), 'professor')).toBe(false);
    expect(canManageTeamAccess(defaultPermissionsForRole('secretaria'), 'secretaria')).toBe(false);
    expect(
      canManageTeamAccess(
        { ...defaultPermissionsForRole('secretaria'), can_view_all_conversations: true },
        'secretaria',
      ),
    ).toBe(true);
  });

  it('owner e admin aparecem como Sempre liberado e não são editáveis', () => {
    const members = parseTeamMembersAccessPayload({
      members: [
        {
          user_id: 'owner-1',
          name: 'Direção',
          role: 'owner',
          exempt: true,
          can_access_system: true,
          can_receive_messages: true,
          can_send_messages: true,
          windows: [],
        },
        {
          user_id: 'admin-1',
          name: 'Admin',
          role: 'admin',
          exempt: true,
          windows: [],
        },
        {
          user_id: 'prof-1',
          name: 'Ana',
          role: 'professor',
          exempt: false,
          windows: [{ weekday: 1, start: '07:00', end: '12:00' }],
        },
      ],
    });
    expect(isTeamMemberAccessEditable(members[0])).toBe(false);
    expect(isTeamMemberAccessEditable(members[1])).toBe(false);
    expect(summarizeMemberAccess(members[0]!)).toBe(TEAM_ACCESS_ALWAYS_ALLOWED);
    expect(isTeamMemberAccessEditable(members[2])).toBe(true);
  });

  it('valida start<end, sobreposição e meia-noite', () => {
    expect(validateAccessWindows([{ weekday: 1, start: '07:00', end: '12:00' }])).toBeNull();
    expect(validateAccessWindows([{ weekday: 1, start: '12:00', end: '07:00' }])).toMatch(/início/);
    expect(validateAccessWindows([{ weekday: 1, start: '22:00', end: '22:00' }])).toMatch(/início/);
    expect(
      validateAccessWindows([
        { weekday: 1, start: '07:00', end: '12:00' },
        { weekday: 1, start: '11:00', end: '13:00' },
      ]),
    ).toMatch(/sobrepostas/);
    expect(
      validateAccessWindows([
        { weekday: 1, start: '07:00', end: '12:00' },
        { weekday: 1, start: '12:00', end: '18:00' },
      ]),
    ).toBeNull();
  });

  it('monta o payload do PUT no formato do contrato', () => {
    expect(teamMemberAccessPath('user-9')).toBe('/api/team/members/user-9/access');
    expect(
      buildTeamMemberAccessPayload({
        can_access_system: true,
        can_receive_messages: false,
        can_send_messages: true,
        windows: [
          { weekday: 5, start: '13:00', end: '18:00' },
          { weekday: 1, start: '07:00', end: '12:00' },
        ],
      }),
    ).toEqual({
      can_access_system: true,
      can_receive_messages: false,
      can_send_messages: true,
      windows: [
        { weekday: 1, start: '07:00', end: '12:00' },
        { weekday: 5, start: '13:00', end: '18:00' },
      ],
    });
  });

  it('copia as faixas do dia para segunda a sexta', () => {
    const copied = copyWindowsToWeekdays(
      [
        { weekday: 1, start: '07:00', end: '12:00' },
        { weekday: 6, start: '08:00', end: '11:00' },
      ],
      1,
    );
    expect(copied.filter((window) => window.weekday === 6)).toEqual([
      { weekday: 6, start: '08:00', end: '11:00' },
    ]);
    expect(copied.filter((window) => window.weekday >= 1 && window.weekday <= 5)).toEqual([
      { weekday: 1, start: '07:00', end: '12:00' },
      { weekday: 2, start: '07:00', end: '12:00' },
      { weekday: 3, start: '07:00', end: '12:00' },
      { weekday: 4, start: '07:00', end: '12:00' },
      { weekday: 5, start: '07:00', end: '12:00' },
    ]);
  });
});
