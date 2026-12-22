import { filterBilling, nextOpenCharge, normalizeBilling, openBillingTotal } from '../src/lib/billing';

describe('normalização de mensalidades e cobranças avulsas', () => {
  const payload = {
    monthly_fees: [
      {
        id: 'fee-1',
        student_id: 'aluno-1',
        student_name: 'Aluno Exemplo',
        month_year: '2026-12',
        amount: 890,
        discount: 0,
        due_date: '2026-12-24',
        status: 'pendente',
      },
      {
        id: 'fee-0',
        student_name: 'Aluno Exemplo',
        month_year: '2026-11',
        amount: 890,
        due_date: '2026-11-10',
        paid_date: '2026-11-08',
        status: 'pago',
      },
    ],
    student_charges: [
      {
        id: 'chg-1',
        description: 'Kit uniforme',
        amount: 185,
        due_date: '2026-12-17',
        status: 'pendente',
      },
    ],
    asaas_charges: [
      {
        id: 'asaas-1',
        monthly_fee_id: 'fee-1',
        pix_payload: '00020126PIXEXEMPLO',
        invoice_url: 'https://example.invalid/boleto',
        identification_field: '23790.00000',
      },
    ],
    payment_charges: [],
  };

  it('une mensalidades, avulsas e dados de Pix/Asaas', () => {
    const items = normalizeBilling(payload, '2026-12-22');
    expect(items).toHaveLength(3);
    const december = items.find((item) => item.id === 'fee:fee-1');
    expect(december?.pixCopyPaste).toBe('00020126PIXEXEMPLO');
    expect(december?.invoiceUrl).toContain('example.invalid');
    expect(december?.status).toBe('soon');
    const extra = items.find((item) => item.id === 'charge:chg-1');
    expect(extra?.kind).toBe('student_charge');
    expect(extra?.status).toBe('overdue');
  });

  it('filtra em aberto e calcula o total', () => {
    const items = normalizeBilling(payload, '2026-12-22');
    expect(filterBilling(items, 'paid')).toHaveLength(1);
    expect(filterBilling(items, 'open')).toHaveLength(2);
    expect(openBillingTotal(items)).toBe(1075);
    expect(nextOpenCharge(items)?.id).toBe('charge:chg-1');
  });
});
