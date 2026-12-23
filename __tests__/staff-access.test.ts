import { normalizeMobileMe } from '../src/lib/mobile-me';
import {
  ACCESS_DISABLED_MESSAGE,
  formatAccessWindowLabel,
  formatNextAccessLabel,
  normalizeStaffAccess,
  resolveStaffAccessBlock,
} from '../src/lib/staff-access';
import {
  canSendStaffMessages,
  canViewAllConversations,
  defaultPermissionsForRole,
  normalizeStaffPermissions,
} from '../src/lib/staff-permissions';
import { staffTabVisibility } from '../src/lib/staff-tabs';

describe('faixas de horário e bloqueio do Modo Equipe', () => {
  it('bloqueia o Modo Equipe quando allowed_now=false e formata o próximo horário em pt-BR', () => {
    const access = normalizeStaffAccess({
      restricted: true,
      allowed_now: false,
      next_window_start: '2026-12-24T07:00:00-03:00',
      disabled: false,
      windows: [{ weekday: 4, start: '07:00', end: '12:00' }],
    });
    const block = resolveStaffAccessBlock({ role: 'professor', access });
    expect(block).toMatchObject({
      kind: 'outside',
      next_window_start: '2026-12-24T07:00:00-03:00',
    });
    expect(formatNextAccessLabel(block?.next_window_start)).toBe(
      'Seu próximo acesso: quinta, 24/12 às 07:00',
    );
    expect(formatAccessWindowLabel(access.windows[0]!)).toBe('Quinta · 07:00–12:00');
  });

  it('trata 403 outside_access_window com next_window_start do corpo', () => {
    const block = resolveStaffAccessBlock({
      role: 'secretaria',
      access: normalizeStaffAccess({ allowed_now: true, windows: [] }),
      apiError: {
        status: 403,
        code: 'outside_access_window',
        nextWindowStart: '2026-12-24T07:00:00-03:00',
      },
    });
    expect(block?.kind).toBe('outside');
    expect(formatNextAccessLabel(block?.next_window_start)).toBe(
      'Seu próximo acesso: quinta, 24/12 às 07:00',
    );
  });

  it('trata 403 access_disabled com a mensagem da direção', () => {
    const block = resolveStaffAccessBlock({
      role: 'professor',
      access: normalizeStaffAccess({ disabled: true, allowed_now: false }),
      apiError: { status: 403, code: 'access_disabled' },
    });
    expect(block?.kind).toBe('disabled');
    expect(ACCESS_DISABLED_MESSAGE).toBe(
      'Seu acesso está desativado. Fale com a direção da escola.',
    );
  });

  it('owner e admin entram normal mesmo com faixa ou 403 de horário', () => {
    const restricted = normalizeStaffAccess({
      restricted: true,
      allowed_now: false,
      next_window_start: '2026-12-24T07:00:00-03:00',
      windows: [{ weekday: 1, start: '07:00', end: '12:00' }],
    });
    expect(resolveStaffAccessBlock({ role: 'owner', access: restricted })).toBeNull();
    expect(
      resolveStaffAccessBlock({
        role: 'admin',
        access: restricted,
        apiError: { status: 403, code: 'outside_access_window' },
      }),
    ).toBeNull();
  });

  it('backend antigo sem access libera o Modo Equipe', () => {
    expect(normalizeStaffAccess(undefined).allowed_now).toBe(true);
    expect(normalizeStaffAccess(null).disabled).toBe(false);
    expect(resolveStaffAccessBlock({ role: 'professor', access: normalizeStaffAccess(undefined) })).toBeNull();

    const me = normalizeMobileMe({
      user: { id: 'u1', email: 'prof@escola.dev' },
      staff_memberships: [
        {
          organization_id: 'org-1',
          organization_name: 'Escola',
          role: 'professor',
        },
      ],
    });
    expect(me.staff_memberships[0]?.access.allowed_now).toBe(true);
    expect(resolveStaffAccessBlock({
      role: me.staff_memberships[0]?.role,
      access: me.staff_memberships[0]?.access,
    })).toBeNull();
  });

  it('não usa o relógio local: allowed_now true permanece liberado', () => {
    const access = normalizeStaffAccess({
      restricted: true,
      allowed_now: true,
      windows: [{ weekday: 0, start: '00:00', end: '00:01' }],
    });
    expect(resolveStaffAccessBlock({ role: 'professor', access })).toBeNull();
  });
});

describe('toggles de mensagem da equipe', () => {
  it('sem can_send_messages o envio fica desligado; ausência = true', () => {
    expect(normalizeStaffPermissions({ can_chat: true }, 'professor').can_send_messages).toBe(true);
    const blocked = normalizeStaffPermissions(
      { can_chat: true, can_send_messages: false, can_receive_messages: true },
      'professor',
    );
    expect(canSendStaffMessages(blocked)).toBe(false);
    expect(blocked.can_chat).toBe(true);
  });

  it('sem can_receive_messages ou can_chat a aba Chat some', () => {
    const noReceive = normalizeStaffPermissions(
      { can_chat: true, can_receive_messages: false },
      'professor',
    );
    expect(noReceive.can_chat).toBe(false);
    expect(staffTabVisibility(noReceive).chat).toBe(false);

    const noChat = normalizeStaffPermissions({ can_chat: false }, 'professor');
    expect(staffTabVisibility(noChat).chat).toBe(false);
    expect(staffTabVisibility(defaultPermissionsForRole('professor')).chat).toBe(true);
  });

  it('owner e admin seguem isentos dos toggles e veem todas as conversas', () => {
    const admin = normalizeStaffPermissions(
      {
        can_chat: true,
        can_send_messages: false,
        can_receive_messages: false,
        can_view_all_conversations: false,
      },
      'admin',
    );
    expect(admin.can_send_messages).toBe(true);
    expect(admin.can_receive_messages).toBe(true);
    expect(admin.can_chat).toBe(true);
    expect(canViewAllConversations(admin, 'admin')).toBe(true);
    expect(canViewAllConversations(defaultPermissionsForRole('professor'), 'professor')).toBe(false);
  });
});
