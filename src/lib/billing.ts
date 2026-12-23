import { mapBillingStatus, monthYearLabel } from '@/lib/format';
import type { StatusKey } from '@/theme/tokens';

export type MonthlyFee = {
  id: string;
  student_id?: string | null;
  student_name?: string | null;
  month_year?: string | null;
  amount?: number | string | null;
  discount?: number | string | null;
  due_date?: string | null;
  paid_date?: string | null;
  status?: string | null;
};

export type PaymentCharge = {
  id: string;
  charge_type?: string | null;
  charge_ref_id?: string | null;
  status?: string | null;
  amount?: number | string | null;
  due_date?: string | null;
  digitable_line?: string | null;
  pix_copy_paste?: string | null;
  paid_at?: string | null;
  paid_via?: string | null;
  description?: string | null;
  invoice_url?: string | null;
  bank_slip_url?: string | null;
};

export type AsaasCharge = {
  id: string;
  monthly_fee_id?: string | null;
  student_charge_id?: string | null;
  status?: string | null;
  amount?: number | string | null;
  due_date?: string | null;
  invoice_url?: string | null;
  bank_slip_url?: string | null;
  identification_field?: string | null;
  pix_payload?: string | null;
  pix_encoded_image?: string | null;
  pix_expiration?: string | null;
  paid_at?: string | null;
};

export type StudentCharge = {
  id: string;
  student_id?: string | null;
  description?: string | null;
  amount?: number | string | null;
  due_date?: string | null;
  status?: string | null;
  paid_date?: string | null;
  asaas_charges?: AsaasCharge[] | null;
};

export type BillingPayload = {
  monthly_fees?: MonthlyFee[] | null;
  payment_charges?: PaymentCharge[] | null;
  student_charges?: StudentCharge[] | null;
  asaas_charges?: AsaasCharge[] | null;
};

export type BillingItem = {
  id: string;
  kind: 'monthly_fee' | 'student_charge';
  title: string;
  subtitle: string;
  amount: number;
  dueDate: string | null;
  status: StatusKey;
  rawStatus: string;
  pixCopyPaste: string | null;
  pixQrImage: string | null;
  digitableLine: string | null;
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
  paidAt: string | null;
  studentId: string | null;
};

export type BillingFilter = 'all' | 'open' | 'paid';

function toAmount(value: number | string | null | undefined): number {
  const amount = typeof value === 'string' ? Number(value) : value;
  return amount != null && Number.isFinite(amount) ? amount : 0;
}

function latestAsaas(charges: AsaasCharge[], feeId: string): AsaasCharge | undefined {
  return charges.find((charge) => charge.monthly_fee_id === feeId);
}

function pickAsaasCharge(charges: AsaasCharge[]): AsaasCharge | undefined {
  return (
    charges.find((charge) => charge.pix_payload || charge.pix_encoded_image || charge.invoice_url || charge.bank_slip_url) ??
    charges[0]
  );
}

function asaasForStudentCharge(charge: StudentCharge, rootCharges: AsaasCharge[]): AsaasCharge | undefined {
  const nested = charge.asaas_charges ?? [];
  if (nested.length > 0) return pickAsaasCharge(nested);
  return pickAsaasCharge(rootCharges.filter((item) => item.student_charge_id === charge.id));
}

function collectAsaasCharges(payload: BillingPayload | null | undefined): AsaasCharge[] {
  const root = payload?.asaas_charges ?? [];
  const nested = (payload?.student_charges ?? []).flatMap((charge) => charge.asaas_charges ?? []);
  const seen = new Set<string>();
  const merged: AsaasCharge[] = [];
  for (const charge of [...root, ...nested]) {
    if (!charge?.id || seen.has(charge.id)) continue;
    seen.add(charge.id);
    merged.push(charge);
  }
  return merged;
}

function chargeForRef(charges: PaymentCharge[], refId: string): PaymentCharge | undefined {
  return charges.find((charge) => charge.charge_ref_id === refId);
}

export function normalizeBilling(payload: BillingPayload | null | undefined, today?: string): BillingItem[] {
  const fees = payload?.monthly_fees ?? [];
  const paymentCharges = payload?.payment_charges ?? [];
  const studentCharges = payload?.student_charges ?? [];
  const asaasCharges = collectAsaasCharges(payload);

  const feeItems: BillingItem[] = fees.map((fee) => {
    const asaas = latestAsaas(asaasCharges, fee.id);
    const payment = chargeForRef(paymentCharges, fee.id);
    const amount = Math.max(0, toAmount(fee.amount) - toAmount(fee.discount));
    const status = mapBillingStatus(fee.status ?? asaas?.status ?? payment?.status, fee.due_date ?? asaas?.due_date, today);
    return {
      id: `fee:${fee.id}`,
      kind: 'monthly_fee',
      title: monthYearLabel(fee.month_year),
      subtitle: fee.student_name ? `${fee.student_name}` : 'Mensalidade',
      amount: asaas?.amount != null ? toAmount(asaas.amount) : amount,
      dueDate: fee.due_date ?? asaas?.due_date ?? null,
      status,
      rawStatus: fee.status ?? 'pendente',
      pixCopyPaste: asaas?.pix_payload ?? payment?.pix_copy_paste ?? null,
      pixQrImage: asaas?.pix_encoded_image ?? null,
      digitableLine: asaas?.identification_field ?? payment?.digitable_line ?? null,
      invoiceUrl: asaas?.invoice_url ?? payment?.invoice_url ?? null,
      bankSlipUrl: asaas?.bank_slip_url ?? payment?.bank_slip_url ?? null,
      paidAt: fee.paid_date ?? asaas?.paid_at ?? payment?.paid_at ?? null,
      studentId: fee.student_id ?? null,
    };
  });

  const extraItems: BillingItem[] = studentCharges.map((charge) => {
    const payment = chargeForRef(paymentCharges, charge.id);
    const asaas = asaasForStudentCharge(charge, asaasCharges);
    const status = mapBillingStatus(charge.status ?? payment?.status ?? asaas?.status, charge.due_date, today);
    return {
      id: `charge:${charge.id}`,
      kind: 'student_charge',
      title: charge.description?.trim() || 'Cobrança avulsa',
      subtitle: 'Avulsa',
      amount: toAmount(charge.amount),
      dueDate: charge.due_date ?? null,
      status,
      rawStatus: charge.status ?? 'pendente',
      pixCopyPaste: asaas?.pix_payload ?? payment?.pix_copy_paste ?? null,
      pixQrImage: asaas?.pix_encoded_image ?? null,
      digitableLine: asaas?.identification_field ?? payment?.digitable_line ?? null,
      invoiceUrl: asaas?.invoice_url ?? payment?.invoice_url ?? null,
      bankSlipUrl: asaas?.bank_slip_url ?? payment?.bank_slip_url ?? null,
      paidAt: charge.paid_date ?? payment?.paid_at ?? asaas?.paid_at ?? null,
      studentId: charge.student_id ?? null,
    };
  });

  const knownRefs = new Set([
    ...fees.map((fee) => fee.id),
    ...studentCharges.map((charge) => charge.id),
  ]);

  const orphanCharges: BillingItem[] = paymentCharges
    .filter((charge) => !charge.charge_ref_id || !knownRefs.has(charge.charge_ref_id))
    .map((charge) => {
      const status = mapBillingStatus(charge.status, charge.due_date, today);
      return {
        id: `payment:${charge.id}`,
        kind: 'student_charge',
        title: charge.description?.trim() || 'Cobrança',
        subtitle: charge.charge_type === 'monthly_fee' ? 'Mensalidade' : 'Avulsa',
        amount: toAmount(charge.amount),
        dueDate: charge.due_date ?? null,
        status,
        rawStatus: charge.status ?? 'pendente',
        pixCopyPaste: charge.pix_copy_paste ?? null,
        pixQrImage: null,
        digitableLine: charge.digitable_line ?? null,
        invoiceUrl: charge.invoice_url ?? null,
        bankSlipUrl: charge.bank_slip_url ?? null,
        paidAt: charge.paid_at ?? null,
        studentId: null,
      };
    });

  return [...feeItems, ...extraItems, ...orphanCharges].sort((a, b) => {
    const aDue = a.dueDate ?? '';
    const bDue = b.dueDate ?? '';
    return bDue.localeCompare(aDue);
  });
}

export function filterBilling(items: BillingItem[], filter: BillingFilter): BillingItem[] {
  if (filter === 'paid') return items.filter((item) => item.status === 'paid');
  if (filter === 'open') {
    return items.filter((item) => item.status !== 'paid' && item.status !== 'cancelled');
  }
  return items;
}

export function openBillingTotal(items: BillingItem[]): number {
  return filterBilling(items, 'open').reduce((sum, item) => sum + item.amount, 0);
}

export function nextOpenCharge(items: BillingItem[]): BillingItem | null {
  const open = filterBilling(items, 'open').slice().sort((a, b) => {
    return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999');
  });
  return open[0] ?? null;
}

export function billingItemId(kind: BillingItem['kind'], chargeId: string): string {
  return kind === 'monthly_fee' ? `fee:${chargeId}` : `charge:${chargeId}`;
}

export function chargeIdFromBillingItem(item: BillingItem): string {
  const separator = item.id.indexOf(':');
  return separator >= 0 ? item.id.slice(separator + 1) : item.id;
}

/** Localiza a cobrança do push (`charge_id` + `charge_kind`) na lista normalizada. */
export function findBillingCharge(
  items: BillingItem[],
  chargeId: string | null | undefined,
  chargeKind?: BillingItem['kind'] | null,
): BillingItem | null {
  const raw = (chargeId ?? '').trim();
  if (!raw) return null;

  const prefixed =
    raw.startsWith('fee:') || raw.startsWith('charge:') || raw.startsWith('payment:') ? raw : null;
  const bare = prefixed ? raw.slice(raw.indexOf(':') + 1) : raw;

  const matches = items.filter((item) => {
    if (chargeKind && item.kind !== chargeKind) return false;
    if (prefixed && item.id === prefixed) return true;
    if (item.id === billingItemId(item.kind, bare)) return true;
    if (item.kind === 'student_charge' && item.id === `payment:${bare}`) return true;
    return chargeIdFromBillingItem(item) === bare;
  });

  if (chargeKind) return matches[0] ?? null;
  return (
    matches.find((item) => item.kind === 'monthly_fee') ??
    matches.find((item) => item.id.startsWith('charge:')) ??
    matches[0] ??
    null
  );
}
