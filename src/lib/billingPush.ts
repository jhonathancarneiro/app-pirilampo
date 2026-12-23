import type { BillingItem } from '@/lib/billing';
import { notificationData } from '@/lib/chatPush';
import type { AppMode } from '@/lib/session-model';

export const BILLING_REMINDER_TYPE = 'billing_reminder';

export type BillingChargeKind = BillingItem['kind'];

export type BillingPushPayload = {
  type: typeof BILLING_REMINDER_TYPE;
  organization_id: string;
  student_id: string;
  guardian_id: string;
  charge_id: string;
  charge_kind: BillingChargeKind;
  trigger: string;
};

export type BillingPushNavigation = {
  mode: 'parent';
  organizationId: string;
  studentId: string;
  guardianId: string;
  chargeId: string;
  chargeKind: BillingChargeKind;
  href: {
    pathname: '/(tabs)/financeiro/[chargeId]';
    params: { chargeId: string; charge_kind: BillingChargeKind };
  };
};

export type BillingPushRefreshPlan = {
  refreshBillingList: boolean;
  refreshChargeDetail: boolean;
  refreshHomeCharge: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function asChargeKind(value: unknown): BillingChargeKind | null {
  return value === 'monthly_fee' || value === 'student_charge' ? value : null;
}

export function parseBillingPush(data: unknown): BillingPushPayload | null {
  const record = asRecord(data);
  if (!record) return null;
  const nested = asRecord(record.data);
  const source = record.type === BILLING_REMINDER_TYPE || !nested ? record : nested;
  if (source.type !== BILLING_REMINDER_TYPE) return null;

  const organizationId = asText(source.organization_id);
  const studentId = asText(source.student_id);
  const guardianId = asText(source.guardian_id);
  const chargeId = asText(source.charge_id);
  const chargeKind = asChargeKind(source.charge_kind);
  const trigger = asText(source.trigger) ?? '';
  if (!organizationId || !studentId || !guardianId || !chargeId || !chargeKind) return null;

  return {
    type: BILLING_REMINDER_TYPE,
    organization_id: organizationId,
    student_id: studentId,
    guardian_id: guardianId,
    charge_id: chargeId,
    charge_kind: chargeKind,
    trigger,
  };
}

export function isBillingPush(data: unknown): data is BillingPushPayload {
  return parseBillingPush(data) !== null;
}

export function billingPushFromNotification(notification: unknown): BillingPushPayload | null {
  return parseBillingPush(notificationData(notification));
}

/** Lembrete de mensalidade sempre abre no Modo Pais, na escola e no filho do payload. */
export function billingPushNavigation(
  data: unknown,
  access: { hasParent: boolean; currentMode: AppMode },
): BillingPushNavigation | null {
  const payload = parseBillingPush(data);
  if (!payload || !access.hasParent) return null;
  return {
    mode: 'parent',
    organizationId: payload.organization_id,
    studentId: payload.student_id,
    guardianId: payload.guardian_id,
    chargeId: payload.charge_id,
    chargeKind: payload.charge_kind,
    href: {
      pathname: '/(tabs)/financeiro/[chargeId]',
      params: { chargeId: payload.charge_id, charge_kind: payload.charge_kind },
    },
  };
}

export function planBillingPushRefresh(data: unknown): BillingPushRefreshPlan | null {
  if (!parseBillingPush(data)) return null;
  return {
    refreshBillingList: true,
    refreshChargeDetail: true,
    refreshHomeCharge: true,
  };
}

type BillingPushListener = (payload: BillingPushPayload) => void;

const refreshListeners = new Set<BillingPushListener>();

export function subscribeBillingPushRefresh(listener: BillingPushListener): () => void {
  refreshListeners.add(listener);
  return () => {
    refreshListeners.delete(listener);
  };
}

export function emitBillingPushRefresh(payload: BillingPushPayload): void {
  for (const listener of refreshListeners) listener(payload);
}

export function resetBillingPushState(): void {
  refreshListeners.clear();
}
