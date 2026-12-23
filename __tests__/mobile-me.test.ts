import {
  canSwitchMode,
  mobileMeFromAuthAndParent,
  normalizeMobileMe,
  resolveInitialMode,
} from '../src/lib/mobile-me';
import { defaultPermissionsForRole } from '../src/lib/staff-permissions';

describe('modo pais e modo equipe', () => {
  it('abre no Modo Equipe quando só há vínculo de staff', () => {
    const me = normalizeMobileMe({
      user: { id: 'u1', email: 'prof@escola.dev' },
      has_parent_access: false,
      parent_organizations: [],
      staff_memberships: [
        {
          organization_id: 'org-1',
          organization_name: 'Escola Aurora',
          role: 'professor',
          permissions: defaultPermissionsForRole('professor'),
        },
      ],
    });
    expect(resolveInitialMode(me, 'parent')).toBe('staff');
    expect(canSwitchMode(me)).toBe(false);
  });

  it('abre no Modo Pais quando só há vínculo de responsável', () => {
    const me = normalizeMobileMe({
      user: { id: 'u2', email: 'pai@escola.dev' },
      has_parent_access: true,
      parent_organizations: [{ id: 'org-1', name: 'Escola Aurora' }],
      staff_memberships: [],
    });
    expect(resolveInitialMode(me, 'staff')).toBe('parent');
  });

  it('respeita o modo persistido quando a conta tem os dois vínculos', () => {
    const me = mobileMeFromAuthAndParent({
      authUser: { id: 'u3', email: 'ambos@escola.dev' },
      authOrganizations: [
        { id: 'org-1', name: 'Escola Aurora', role: 'responsavel' },
        { id: 'org-1', name: 'Escola Aurora', role: 'professor' },
      ],
      parentMe: {
        user: { id: 'u3', email: 'ambos@escola.dev' },
        organizations: [{ id: 'org-1', name: 'Escola Aurora' }],
        children: [{ student_id: 'aluno-1' }],
      },
    });
    expect(canSwitchMode(me)).toBe(true);
    expect(resolveInitialMode(me, 'staff')).toBe('staff');
    expect(resolveInitialMode(me, null)).toBe('parent');
  });

  it('professor não recebe can_create_announcements', () => {
    expect(defaultPermissionsForRole('professor').can_create_announcements).toBe(false);
    expect(defaultPermissionsForRole('secretaria').can_create_announcements).toBe(true);
    const me = normalizeMobileMe({
      user: { id: 'u1', email: 'prof@escola.dev' },
      staff_memberships: [{ organization_id: 'org-1', organization_name: 'Escola', role: 'professor' }],
    });
    expect(me.staff_memberships[0]?.permissions.can_create_announcements).toBe(false);
    expect(me.staff_memberships[0]?.permissions.can_send_messages).toBe(true);
    expect(me.staff_memberships[0]?.access.allowed_now).toBe(true);
  });
});
