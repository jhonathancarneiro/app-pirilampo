import { filterBilling, findBillingCharge, nextOpenCharge, normalizeBilling, openBillingTotal } from '../src/lib/billing';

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

  it('lê Pix, QR e link Asaas aninhados em student_charges[].asaas_charges', () => {
    const items = normalizeBilling(
      {
        monthly_fees: [],
        payment_charges: [],
        asaas_charges: [],
        student_charges: [
          {
            id: 'chg-avulsa',
            student_id: 'aluno-1',
            description: 'Passeio escolar',
            amount: 75,
            due_date: '2026-12-28',
            status: 'pendente',
            asaas_charges: [
              {
                id: 'asaas-avulsa-1',
                student_charge_id: 'chg-avulsa',
                pix_payload: '00020126PIXAVULSA',
                pix_encoded_image: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
                invoice_url: 'https://example.invalid/asaas/avulsa',
                bank_slip_url: 'https://example.invalid/boleto/avulsa',
                identification_field: '23790.11111',
              },
            ],
          },
        ],
      },
      '2026-12-22',
    );

    const extra = items.find((item) => item.id === 'charge:chg-avulsa');
    expect(extra?.kind).toBe('student_charge');
    expect(extra?.pixCopyPaste).toBe('00020126PIXAVULSA');
    expect(extra?.pixQrImage).toBe('iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB');
    expect(extra?.invoiceUrl).toBe('https://example.invalid/asaas/avulsa');
    expect(extra?.bankSlipUrl).toBe('https://example.invalid/boleto/avulsa');
    expect(extra?.digitableLine).toBe('23790.11111');
  });

  it('mantém compatibilidade com asaas_charges na raiz ligados por student_charge_id', () => {
    const items = normalizeBilling(
      {
        student_charges: [
          {
            id: 'chg-raiz',
            description: 'Material',
            amount: 40,
            due_date: '2026-12-30',
            status: 'pendente',
          },
        ],
        asaas_charges: [
          {
            id: 'asaas-raiz-1',
            student_charge_id: 'chg-raiz',
            pix_payload: '00020126PIXRAIZ',
            invoice_url: 'https://example.invalid/asaas/raiz',
          },
        ],
      },
      '2026-12-22',
    );
    const extra = items.find((item) => item.id === 'charge:chg-raiz');
    expect(extra?.pixCopyPaste).toBe('00020126PIXRAIZ');
    expect(extra?.invoiceUrl).toContain('asaas/raiz');
  });

  it('localiza mensalidade e cobrança avulsa pelo charge_id do lembrete', () => {
    const items = normalizeBilling(payload, '2026-12-22');
    expect(findBillingCharge(items, 'fee-1', 'monthly_fee')?.id).toBe('fee:fee-1');
    expect(findBillingCharge(items, 'chg-1', 'student_charge')?.id).toBe('charge:chg-1');
    expect(findBillingCharge(items, 'fee:fee-1')?.kind).toBe('monthly_fee');
  });
});
