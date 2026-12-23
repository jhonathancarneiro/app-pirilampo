import {
  chatNotificationBehavior,
  chatPushNavigation,
  emitChatPushRefresh,
  isChatPush,
  matchesOpenConversation,
  parseChatPush,
  planChatPushRefresh,
  resetChatPushState,
  setOpenConversation,
  shouldShowChatBanner,
  subscribeChatPushRefresh,
  type OpenConversation,
} from '../src/lib/chatPush';
import {
  createConversationRefreshController,
  runPullToRefresh,
} from '../src/lib/conversationRefresh';
import {
  PARENT_PUSH_TOKEN_REGISTER_PATHS,
  STAFF_PUSH_TOKEN_PATHS,
  parentPushOrganizationId,
  staffChatOrganizationIds,
  staffPushTokenPayload,
} from '../src/lib/push-token-paths';
import {
  registerPushToken,
  registerStaffPushToken,
  setApiSession,
  unregisterStaffPushToken,
} from '../src/services/api';

const OPEN_PARENT: OpenConversation = {
  organizationId: 'org-1',
  studentId: 'aluno-1',
  guardianId: 'resp-1',
  mode: 'parent',
};

const OPEN_STAFF: OpenConversation = {
  organizationId: 'org-1',
  studentId: 'aluno-1',
  guardianId: 'resp-1',
  mode: 'staff',
};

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

describe('push de chat no lugar do polling', () => {
  afterEach(() => {
    resetChatPushState();
    jest.useRealTimers();
  });

  it('reconhece o payload chat_message do backend', () => {
    expect(isChatPush(chatPush())).toBe(true);
    expect(parseChatPush(chatPush({ sender_kind: 'guardian' }))?.sender_kind).toBe('guardian');
    expect(isChatPush({ type: 'announcement', student_id: 'aluno-1' })).toBe(false);
    expect(isChatPush({ type: 'chat_message', student_id: 'aluno-1' })).toBe(false);
  });

  it('casa a conversa aberta por organization_id, student_id e guardian_id', () => {
    const payload = parseChatPush(chatPush());
    expect(payload).not.toBeNull();
    expect(matchesOpenConversation(payload!, OPEN_PARENT)).toBe(true);
    expect(matchesOpenConversation(payload!, OPEN_STAFF)).toBe(true);
    expect(
      matchesOpenConversation(payload!, { ...OPEN_PARENT, studentId: 'aluno-2' }),
    ).toBe(false);
    expect(
      matchesOpenConversation(chatPush({ guardian_id: 'resp-9' }), OPEN_STAFF),
    ).toBe(false);
  });

  it('não dispara fetch periódico: avançar 30 s não recarrega a conversa', () => {
    jest.useFakeTimers();
    const fetchConversation = jest.fn();
    const controller = createConversationRefreshController(fetchConversation);

    controller.onFocus();
    expect(fetchConversation).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(30_000);
    expect(fetchConversation).toHaveBeenCalledTimes(1);
  });

  it('push da conversa aberta dispara refetch e suprime o banner', () => {
    const fetchConversation = jest.fn();
    const fetchList = jest.fn();
    const controller = createConversationRefreshController(fetchConversation);
    controller.onFocus();
    fetchConversation.mockClear();

    setOpenConversation(OPEN_PARENT);
    const payload = parseChatPush(chatPush())!;
    const plan = planChatPushRefresh(payload, OPEN_PARENT);

    expect(plan?.refreshOpenConversation).toBe(true);
    controller.onChatPush(Boolean(plan?.refreshOpenConversation));
    expect(fetchConversation).toHaveBeenCalledTimes(1);
    expect(shouldShowChatBanner(payload, OPEN_PARENT)).toBe(false);
    expect(chatNotificationBehavior(payload, OPEN_PARENT)).toEqual({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: true,
    });

    subscribeChatPushRefresh(() => {
      fetchList();
    });
    emitChatPushRefresh(payload);
    expect(fetchList).toHaveBeenCalledTimes(1);
  });

  it('push de outra conversa mostra banner e atualiza a lista', () => {
    const fetchConversation = jest.fn();
    const fetchList = jest.fn();
    const controller = createConversationRefreshController(fetchConversation);
    controller.onFocus();
    fetchConversation.mockClear();

    setOpenConversation(OPEN_STAFF);
    const other = parseChatPush(chatPush({ student_id: 'aluno-2', guardian_id: 'resp-2', sender_kind: 'guardian' }))!;
    const plan = planChatPushRefresh(other, OPEN_STAFF);

    expect(plan?.refreshOpenConversation).toBe(false);
    expect(plan?.refreshConversationList).toBe(true);
    expect(plan?.refreshParentMessages).toBe(true);
    controller.onChatPush(Boolean(plan?.refreshOpenConversation));
    expect(fetchConversation).not.toHaveBeenCalled();
    expect(shouldShowChatBanner(other, OPEN_STAFF)).toBe(true);
    expect(chatNotificationBehavior(other, OPEN_STAFF).shouldShowBanner).toBe(true);
    expect(chatNotificationBehavior(other, OPEN_STAFF).shouldShowList).toBe(true);

    subscribeChatPushRefresh(() => {
      fetchList();
    });
    emitChatPushRefresh(other);
    expect(fetchList).toHaveBeenCalledTimes(1);
  });

  it('puxar para atualizar chama o fetch', async () => {
    const fetchConversation = jest.fn().mockResolvedValue(undefined);
    const setRefreshing = jest.fn();
    const controller = createConversationRefreshController(fetchConversation);

    await controller.onPullToRefresh();
    expect(fetchConversation).toHaveBeenCalledTimes(1);

    await runPullToRefresh(fetchConversation, setRefreshing);
    expect(fetchConversation).toHaveBeenCalledTimes(2);
    expect(setRefreshing).toHaveBeenNthCalledWith(1, true);
    expect(setRefreshing).toHaveBeenLastCalledWith(false);
  });

  it('navega para o modo certo ao tocar no push', () => {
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
    expect(
      chatPushNavigation(chatPush({ sender_kind: 'guardian' }), {
        hasParent: true,
        hasStaff: true,
        currentMode: 'parent',
      }),
    ).toMatchObject({
      mode: 'staff',
      href: {
        pathname: '/staff/thread',
        params: { student_id: 'aluno-1', guardian_id: 'resp-1' },
      },
    });
  });

  it('usa rotas distintas para token da equipe e dos pais', () => {
    expect(PARENT_PUSH_TOKEN_REGISTER_PATHS).toEqual([
      '/api/parent/push-tokens',
      '/api/parent/push-token',
    ]);
    expect(STAFF_PUSH_TOKEN_PATHS).toEqual([
      '/api/mobile/push-tokens',
      '/api/mobile/push-token',
    ]);
    expect(staffPushTokenPayload('ExponentPushToken[x]', 'ios', 'Pixel')).toEqual({
      expo_push_token: 'ExponentPushToken[x]',
      platform: 'ios',
      device_name: 'Pixel',
    });
  });

  it('registra o token da equipe só nas escolas com can_chat', () => {
    expect(
      staffChatOrganizationIds([
        {
          organization_id: 'org-chat',
          organization_name: 'Escola A',
          role: 'secretaria',
          permissions: {
            can_chat: true,
            can_daily_agenda: true,
            can_attendance: false,
            can_occurrences: false,
            can_view_announcements: true,
            can_create_announcements: true,
            can_send_messages: true,
            can_receive_messages: true,
            can_view_all_conversations: false,
          },
          access: {
            restricted: false,
            allowed_now: true,
            next_window_start: null,
            disabled: false,
            windows: [],
          },
        },
        {
          organization_id: 'org-sem-chat',
          organization_name: 'Escola B',
          role: 'professor',
          permissions: {
            can_chat: false,
            can_daily_agenda: true,
            can_attendance: true,
            can_occurrences: true,
            can_view_announcements: true,
            can_create_announcements: false,
            can_send_messages: true,
            can_receive_messages: false,
            can_view_all_conversations: false,
          },
          access: {
            restricted: false,
            allowed_now: true,
            next_window_start: null,
            disabled: false,
            windows: [],
          },
        },
        {
          organization_id: 'org-chat',
          organization_name: 'Escola A',
          role: 'admin',
          permissions: {
            can_chat: true,
            can_daily_agenda: true,
            can_attendance: true,
            can_occurrences: true,
            can_view_announcements: true,
            can_create_announcements: true,
            can_send_messages: true,
            can_receive_messages: true,
            can_view_all_conversations: true,
          },
          access: {
            restricted: false,
            allowed_now: true,
            next_window_start: null,
            disabled: false,
            windows: [],
          },
        },
      ]),
    ).toEqual(['org-chat']);
    expect(parentPushOrganizationId([{ id: 'org-pais' }], 'org-equipe')).toBe('org-pais');
    expect(parentPushOrganizationId([{ id: 'org-pais' }], 'org-pais')).toBe('org-pais');
  });

  it('no Modo Equipe registra e desativa só em /api/mobile/push-tokens', async () => {
    const calls: { url: string; method?: string; headers: Record<string, string>; body: unknown }[] = [];
    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({
        url: String(input),
        method: init?.method,
        headers,
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      return {
        ok: true,
        status: 201,
        text: async () => '{}',
        json: async () => ({}),
      } as Response;
    });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    setApiSession('jwt-equipe', 'org-ativa');

    try {
      await registerStaffPushToken('ExponentPushToken[staff]', 'org-chat', 'android', 'Pixel');
      await unregisterStaffPushToken('ExponentPushToken[staff]', 'org-chat');
      await registerPushToken('ExponentPushToken[parent]', 'ios', 'org-pais');
    } finally {
      globalThis.fetch = originalFetch;
      setApiSession(null, null);
    }

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      'POST /api/mobile/push-tokens',
      'DELETE /api/mobile/push-tokens',
      'POST /api/parent/push-tokens',
    ]);
    expect(calls[0]?.headers.Authorization).toBe('Bearer jwt-equipe');
    expect(calls[0]?.headers['X-Organization-Id']).toBe('org-chat');
    expect(calls[0]?.body).toEqual({
      expo_push_token: 'ExponentPushToken[staff]',
      platform: 'android',
      device_name: 'Pixel',
    });
    expect(calls[1]?.headers['X-Organization-Id']).toBe('org-chat');
    expect(calls[1]?.body).toEqual({ expo_push_token: 'ExponentPushToken[staff]' });
    expect(calls.some((call) => call.url.includes('/api/parent/push-tokens') && call.headers['X-Organization-Id'] === 'org-chat')).toBe(false);
  });

  it('tolera 404 no endpoint da equipe até o backend publicar a rota', async () => {
    const fetchMock = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({
      ok: false,
      status: 404,
      text: async () => '',
      json: async () => ({ error: 'not found' }),
    }));
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    setApiSession('jwt-equipe', 'org-chat');

    try {
      await expect(
        registerStaffPushToken('ExponentPushToken[staff]', 'org-chat', 'ios'),
      ).resolves.toBeUndefined();
      await expect(
        unregisterStaffPushToken('ExponentPushToken[staff]', 'org-chat'),
      ).resolves.toBeUndefined();
    } finally {
      globalThis.fetch = originalFetch;
      setApiSession(null, null);
    }

    expect(fetchMock).toHaveBeenCalled();
    const paths = fetchMock.mock.calls.map((call) => new URL(String(call[0])).pathname);
    expect(paths.every((path) => path.startsWith('/api/mobile/push-token'))).toBe(true);
    expect(paths.some((path) => path.includes('/api/parent/'))).toBe(false);
  });
});
