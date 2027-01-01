import { resolveAgendaTab } from '../src/lib/agenda-tab';
import { mergeOrganization, organizationFromParentMe, organizationsForParentProfile } from '../src/lib/parent-org';
import { resolveExpoProjectId } from '../src/lib/project-id';

describe('contrato complementar com /api/parent/me, push e agenda', () => {
  it('usa organization.name, slug e logo_url do payload de /me', () => {
    const org = organizationFromParentMe(
      {
        organization_id: 'org-1',
        organization: {
          id: 'org-1',
          name: 'Escola Aurora',
          slug: 'aurora',
          logo_url: 'https://example.invalid/logo.png',
        },
      },
      { id: 'org-1', name: 'Escola' },
    );
    expect(org).toMatchObject({
      id: 'org-1',
      name: 'Escola Aurora',
      slug: 'aurora',
      logo_url: 'https://example.invalid/logo.png',
    });
  });

  it('carrega filhos pelas escolas de responsável, mesmo quando o login é da equipe', () => {
    const orgs = organizationsForParentProfile(
      [{ id: 'org-1', name: 'Escola Aurora' }],
      [{ id: 'org-1', name: 'Escola Aurora', role: 'owner' }],
    );
    expect(orgs).toEqual([{ id: 'org-1', name: 'Escola Aurora' }]);
    expect(
      organizationsForParentProfile([], [{ id: 'org-2', name: 'Escola Horizonte', role: 'owner' }]),
    ).toEqual([{ id: 'org-2', name: 'Escola Horizonte', role: 'owner' }]);
  });

  it('mescla branding na lista de escolas já conhecida', () => {
    const merged = mergeOrganization(
      [{ id: 'org-1', name: 'Escola', slug: null, logo_url: null }],
      { id: 'org-1', name: 'Escola Aurora', slug: 'aurora', logo_url: null },
    );
    expect(merged[0]?.name).toBe('Escola Aurora');
    expect(merged[0]?.slug).toBe('aurora');
  });

  it('resolve o projectId do Expo Push na ordem pedida', () => {
    expect(
      resolveExpoProjectId({
        expoConfigProjectId: 'from-extra',
        easConfigProjectId: 'from-eas',
        envProjectId: 'from-env',
      }),
    ).toBe('from-extra');
    expect(
      resolveExpoProjectId({
        easConfigProjectId: 'from-eas',
        envProjectId: 'from-env',
      }),
    ).toBe('from-eas');
    expect(resolveExpoProjectId({ envProjectId: 'from-env' })).toBe('from-env');
  });

  it('seleciona a sub-aba pedida da Agenda', () => {
    expect(resolveAgendaTab('boletim')).toBe('boletim');
    expect(resolveAgendaTab(['tarefas'])).toBe('tarefas');
    expect(resolveAgendaTab('desconhecida')).toBe('diario');
  });
});
