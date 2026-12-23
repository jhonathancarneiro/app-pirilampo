import {
  billingItemId,
  findBillingCharge,
  normalizeBilling,
} from '../src/lib/billing';
import {
  billingPushFromNotification,
  billingPushNavigation,
  emitBillingPushRefresh,
  isBillingPush,
  parseBillingPush,
  planBillingPushRefresh,
  resetBillingPushState,
  subscribeBillingPushRefresh,
} from '../src/lib/billingPush';
import { chatPushNavigation, isChatPush, parseChatPush } from '../src/lib/chatPush';
import { PUSH_CATEGORIES, PUSH_CATEGORY_LABELS, normalizePushPreferences } from '../src/lib/push-preferences';

function billingPush(overrides: Record<string, unknown> = {}) {
  return {
    type: 'billing_reminder',
    organization_id: 'org-2',
    student_id: 'aluno-2',
    guardian_id: 'resp-2',
    charge_id: 'fee-9',
    charge_kind: 'monthly_fee',
    trigger: '3',
    ...overrides,
  };
}

function chatPush(overrides: Record<string, unknown> = {}) {
  return {
    type: 'chat_message',
    organization_id: 'org-1',
    student_id: 'aluno-1',
    guardian_id: 'resp-1',
    message_id: 'msg-1',
    sender_kind: 'school',
    ...overrides,
  };
}

const billingPayload = {
  monthly_fees: [
    {
      id: 'fee-9',
      student_id: 'aluno-2',
      student_name: 'Aluno Dois',
      month_year: '2026-12',
      amount: 890,
      due_date: '2026-12-24',
      status: 'pendente',
    },
  ],
  student_charges: [
    {
      id: 'chg-4',
      student_id: 'aluno-2',
      description: 'Passeio',
      amount: 75,
      due_date: '2026-12-28',
      status: 'pendente',
    },
  ],
  asaas_charges: [
    {
      id: 'asaas-9',
      monthly_fee_id: 'fee-9',
      pix_payload: '00020126PIXLEMBRETE',
      invoice_url: 'https://example.invalid/boleto/fee-9',
    },
  ],
  payment_charges: [],
};

describe('push de lembrete de mensalidade', () => {
  afterEach(() => {
    resetBillingPushState();
  });

  it('reconhece billing_reminder e ignora payload incompleto ou de outro tipo', () => {
    expect(isBillingPush(billingPush())).toBe(true);
    expect(parseBillingPush(billingPush({ charge_kind: 'student_charge', charge_id: 'chg-4' }))).toMatchObject({
      charge_id: 'chg-4',
      charge_kind: 'student_charge',
      trigger: '3',
    });
    expect(isBillingPush(billingPush({ charge_id: '' }))).toBe(false);
    expect(isBillingPush({ type: 'billing_reminder', organization_id: 'org-2' })).toBe(false);
    expect(isBillingPush(chatPush())).toBe(false);
    expect(isChatPush(billingPush())).toBe(false);
  });

  it('lê o data aninhado da notificação Expo', () => {
    const nested = billingPushFromNotification({
      request: { content: { data: billingPush() } },
    });
    expect(nested?.charge_id).toBe('fee-9');
    expect(nested?.organization_id).toBe('org-2');
  });

  it('abre a cobrança no Modo Pais, inclusive saindo do Modo Equipe e de outra escola', () => {
    const target = billingPushNavigation(billingPush(), {
      hasParent: true,
      currentMode: 'staff',
    });
    expect(target).toMatchObject({
      mode: 'parent',
      organizationId: 'org-2',
      studentId: 'aluno-2',
      chargeId: 'fee-9',
      chargeKind: 'monthly_fee',
      href: {
        pathname: '/(tabs)/financeiro/[chargeId]',
        params: { chargeId: 'fee-9', charge_kind: 'monthly_fee' },
      },
    });
    expect(
      billingPushNavigation(billingPush({ charge_kind: 'student_charge', charge_id: 'chg-4' }), {
        hasParent: true,
        currentMode: 'parent',
      })?.href.params,
    ).toEqual({ chargeId: 'chg-4', charge_kind: 'student_charge' });
    expect(billingPushNavigation(billingPush(), { hasParent: false, currentMode: 'staff' })).toBeNull();
  });

  it('encontra a cobrança certa na lista do responsável', () => {
    const items = normalizeBilling(billingPayload, '2026-12-22');
    expect(billingItemId('monthly_fee', 'fee-9')).toBe('fee:fee-9');
    expect(findBillingCharge(items, 'fee-9', 'monthly_fee')?.pixCopyPaste).toBe('00020126PIXLEMBRETE');
    expect(findBillingCharge(items, 'chg-4', 'student_charge')?.title).toBe('Passeio');
    expect(findBillingCharge(items, 'fee-9', 'student_charge')).toBeNull();
    expect(findBillingCharge(items, 'inexistente', 'monthly_fee')).toBeNull();
  });

  it('com o app em primeiro plano o lembrete pede recarga da lista e do detalhe', () => {
    const plan = planBillingPushRefresh(billingPush());
    expect(plan).toEqual({
      refreshBillingList: true,
      refreshChargeDetail: true,
      refreshHomeCharge: true,
    });
    expect(planBillingPushRefresh(chatPush())).toBeNull();

    const refresh = jest.fn();
    subscribeBillingPushRefresh(refresh);
    emitBillingPushRefresh(parseBillingPush(billingPush())!);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('push de chat continua reconhecido e roteado', () => {
    expect(parseChatPush(chatPush())?.message_id).toBe('msg-1');
    expect(
      chatPushNavigation(chatPush({ sender_kind: 'school' }), {
        hasParent: true,
        hasStaff: true,
        currentMode: 'staff',
      }),
    ).toMatchObject({
      mode: 'parent',
      href: { pathname: '/(tabs)/mensagens', params: { tab: 'chat' } },
    });
    expect(billingPushNavigation(chatPush(), { hasParent: true, currentMode: 'parent' })).toBeNull();
  });

  it('tolera backend antigo: tipo desconhecido não navega e billing continua nas preferências', () => {
    expect(parseBillingPush({ type: 'announcement', charge_id: 'fee-9' })).toBeNull();
    expect(parseBillingPush(null)).toBeNull();
    expect(billingPushNavigation({ type: 'billing' }, { hasParent: true, currentMode: 'parent' })).toBeNull();
    expect(PUSH_CATEGORIES).toContain('billing');
    expect(PUSH_CATEGORY_LABELS.billing).toBe('Cobranças e mensalidades');
    expect(normalizePushPreferences({ billing: false }).billing).toBe(false);
    expect(normalizePushPreferences({}).billing).toBe(true);
  });
});
