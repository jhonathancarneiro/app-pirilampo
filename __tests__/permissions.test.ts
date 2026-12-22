import {
  canViewFinance,
  homeQuickActions,
  thirdQuickAction,
  visibleTabCount,
} from '../src/lib/permissions';

const children = [
  {
    student_id: '1',
    organization_id: 'escola-a',
    is_financial_responsible: true,
    can_receive_messages: true,
  },
  {
    student_id: '2',
    organization_id: 'escola-b',
    is_financial_responsible: false,
    can_receive_messages: false,
  },
];

describe('ocultação do Financeiro e 3º atalho', () => {
  it('mostra Financeiro quando há responsável financeiro na escola ativa', () => {
    expect(canViewFinance(children, 'escola-a')).toBe(true);
    expect(visibleTabCount(true)).toBe(5);
    expect(thirdQuickAction(true)).toMatchObject({ id: 'pix', label: 'Pix / Boletos', href: '/financeiro' });
  });

  it('oculta Financeiro e troca o 3º atalho por Tarefas sem permissão', () => {
    expect(canViewFinance(children, 'escola-b')).toBe(false);
    expect(visibleTabCount(false)).toBe(4);
    expect(thirdQuickAction(false)).toMatchObject({
      id: 'tarefas',
      label: 'Tarefas',
      href: '/agenda?tab=tarefas',
    });
    expect(homeQuickActions(false).map((item) => item.label)).toEqual([
      'Diário',
      'Boletim',
      'Tarefas',
      'Mensagens',
    ]);
  });
});
