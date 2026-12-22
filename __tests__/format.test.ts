import {
  daysUntil,
  formatCurrency,
  formatDateBR,
  mapBillingStatus,
  statusLabel,
} from '../src/lib/format';

describe('formatadores de moeda, status e data', () => {
  it('formata reais em pt-BR', () => {
    expect(formatCurrency(890).replace(/\s/g, ' ')).toBe('R$ 890,00');
    expect(formatCurrency('185.5').replace(/\s/g, ' ')).toBe('R$ 185,50');
  });

  it('formata datas ISO no padrão brasileiro', () => {
    expect(formatDateBR('2026-12-24')).toBe('24/12/2026');
  });

  it('classifica status de cobrança pela data civil', () => {
    expect(mapBillingStatus('pago', '2026-12-01', '2026-12-22')).toBe('paid');
    expect(mapBillingStatus('pendente', '2026-12-24', '2026-12-22')).toBe('soon');
    expect(mapBillingStatus('pendente', '2026-12-17', '2026-12-22')).toBe('overdue');
    expect(mapBillingStatus('pendente', '2026-12-30', '2026-12-22')).toBe('due');
    expect(statusLabel('overdue')).toBe('Vencido');
    expect(daysUntil('2026-12-24', '2026-12-22')).toBe(2);
  });
});
