import { guardianForOrganization, guardianIdForOrganization } from '../src/lib/parent-guardian';
import { DEFAULT_PUSH_PREFERENCES, normalizePushPreferences } from '../src/lib/push-preferences';

const schoolA = {
  id: 'guard-a',
  name: 'Carla A',
  email: 'carla.a@escola.dev',
  phone: null,
};
const schoolB = {
  id: 'guard-b',
  name: 'Carla B',
  email: 'carla.b@escola.dev',
  phone: null,
};

describe('guardian da escola ativa', () => {
  const profile = {
    organization_id: 'escola-a',
    guardian: schoolA,
    guardians_by_organization: {
      'escola-a': schoolA,
      'escola-b': schoolB,
    },
  };

  it('usa o guardian da escola ativa, não o da primeira escola', () => {
    expect(guardianIdForOrganization(profile, 'escola-b')).toBe('guard-b');
    expect(guardianForOrganization(profile, 'escola-b')?.name).toBe('Carla B');
    expect(guardianIdForOrganization(profile, 'escola-a')).toBe('guard-a');
  });

  it('não devolve o guardian da primeira escola quando a ativa é outra e o mapa falta', () => {
    expect(
      guardianIdForOrganization(
        { organization_id: 'escola-a', guardian: schoolA },
        'escola-b',
      ),
    ).toBeNull();
  });
});

describe('preferência de push do chat', () => {
  it('inclui chat ligado por padrão e aceita o valor do backend', () => {
    expect(DEFAULT_PUSH_PREFERENCES.chat).toBe(true);
    expect(normalizePushPreferences(null).chat).toBe(true);
    expect(normalizePushPreferences({ chat: false }).chat).toBe(false);
    expect(normalizePushPreferences({ preferences: { chat: true } }).chat).toBe(true);
  });
});
