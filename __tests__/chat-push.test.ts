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
import { PUSH_TOKEN_REGISTER_PATHS } from '../src/lib/push-token-paths';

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

  it('tenta os endpoints de token da equipe e dos pais', () => {
    expect(PUSH_TOKEN_REGISTER_PATHS).toEqual([
      '/api/mobile/push-tokens',
      '/api/parent/push-tokens',
      '/api/parent/push-token',
    ]);
  });
});
