import type { AppMode } from '@/lib/session-model';

export const CHAT_PUSH_TYPE = 'chat_message';

export type ChatSenderKind = 'school' | 'guardian';

export type ChatPushPayload = {
  type: typeof CHAT_PUSH_TYPE;
  organization_id: string;
  student_id: string;
  guardian_id: string;
  message_id: string;
  sender_kind: ChatSenderKind;
};

export type OpenConversation = {
  organizationId: string;
  studentId: string;
  guardianId: string | null;
  mode: AppMode;
};

export type ChatNotificationBehavior = {
  shouldShowBanner: boolean;
  shouldShowList: boolean;
  shouldPlaySound: boolean;
  shouldSetBadge: boolean;
};

export type ChatPushRefreshPlan = {
  refreshOpenConversation: boolean;
  refreshConversationList: boolean;
  refreshParentMessages: boolean;
};

export type ChatPushNavigation = {
  mode: AppMode;
  organizationId: string;
  studentId: string;
  guardianId: string;
  href:
    | { pathname: '/(tabs)/mensagens'; params: { tab: 'chat' } }
    | {
        pathname: '/staff/thread';
        params: { student_id: string; guardian_id: string };
      };
};

const DEFAULT_BEHAVIOR: ChatNotificationBehavior = {
  shouldShowBanner: true,
  shouldShowList: true,
  shouldPlaySound: false,
  shouldSetBadge: true,
};

const SILENT_BEHAVIOR: ChatNotificationBehavior = {
  shouldShowBanner: false,
  shouldShowList: false,
  shouldPlaySound: false,
  shouldSetBadge: true,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

function asSenderKind(value: unknown): ChatSenderKind | null {
  return value === 'school' || value === 'guardian' ? value : null;
}

export function notificationData(notification: unknown): unknown {
  const root = asRecord(notification);
  if (!root) return notification;
  const request = asRecord(root.request);
  const content = asRecord(request?.content) ?? asRecord(root.content);
  if (content && 'data' in content) return content.data;
  if ('data' in root) return root.data;
  return notification;
}

export function parseChatPush(data: unknown): ChatPushPayload | null {
  const record = asRecord(data);
  if (!record) return null;
  const nested = asRecord(record.data);
  const source = record.type === CHAT_PUSH_TYPE || !nested ? record : nested;
  if (source.type !== CHAT_PUSH_TYPE) return null;

  const organizationId = asText(source.organization_id);
  const studentId = asText(source.student_id);
  const guardianId = asText(source.guardian_id);
  const messageId = asText(source.message_id);
  const senderKind = asSenderKind(source.sender_kind);
  if (!organizationId || !studentId || !guardianId || !messageId || !senderKind) return null;

  return {
    type: CHAT_PUSH_TYPE,
    organization_id: organizationId,
    student_id: studentId,
    guardian_id: guardianId,
    message_id: messageId,
    sender_kind: senderKind,
  };
}

export function isChatPush(data: unknown): data is ChatPushPayload {
  return parseChatPush(data) !== null;
}

export function matchesOpenConversation(
  push: ChatPushPayload | unknown,
  open: OpenConversation | null | undefined,
): boolean {
  const payload = parseChatPush(push) ?? (isChatPush(push) ? push : null);
  if (!payload || !open) return false;
  if (payload.organization_id !== open.organizationId) return false;
  if (payload.student_id !== open.studentId) return false;
  if (open.guardianId && payload.guardian_id !== open.guardianId) return false;
  return true;
}

export function shouldShowChatBanner(
  data: unknown,
  open: OpenConversation | null | undefined,
): boolean {
  const payload = parseChatPush(data);
  if (!payload) return true;
  return !matchesOpenConversation(payload, open);
}

export function chatNotificationBehavior(
  data: unknown,
  open: OpenConversation | null | undefined,
): ChatNotificationBehavior {
  return shouldShowChatBanner(data, open) ? DEFAULT_BEHAVIOR : SILENT_BEHAVIOR;
}

export function planChatPushRefresh(
  data: unknown,
  open: OpenConversation | null | undefined,
): ChatPushRefreshPlan | null {
  const payload = parseChatPush(data);
  if (!payload) return null;
  return {
    refreshOpenConversation: matchesOpenConversation(payload, open),
    refreshConversationList: true,
    refreshParentMessages: true,
  };
}

export function resolveChatPushMode(
  senderKind: ChatSenderKind,
  access: { hasParent: boolean; hasStaff: boolean; currentMode: AppMode },
): AppMode {
  if (senderKind === 'school' && access.hasParent) return 'parent';
  if (senderKind === 'guardian' && access.hasStaff) return 'staff';
  if (access.hasParent && !access.hasStaff) return 'parent';
  if (access.hasStaff && !access.hasParent) return 'staff';
  return access.currentMode;
}

export function chatPushNavigation(
  data: unknown,
  access: { hasParent: boolean; hasStaff: boolean; currentMode: AppMode },
): ChatPushNavigation | null {
  const payload = parseChatPush(data);
  if (!payload) return null;
  const mode = resolveChatPushMode(payload.sender_kind, access);
  if (mode === 'staff') {
    return {
      mode,
      organizationId: payload.organization_id,
      studentId: payload.student_id,
      guardianId: payload.guardian_id,
      href: {
        pathname: '/staff/thread',
        params: { student_id: payload.student_id, guardian_id: payload.guardian_id },
      },
    };
  }
  return {
    mode: 'parent',
    organizationId: payload.organization_id,
    studentId: payload.student_id,
    guardianId: payload.guardian_id,
    href: { pathname: '/(tabs)/mensagens', params: { tab: 'chat' } },
  };
}

type ChatPushListener = (payload: ChatPushPayload) => void;

let openConversation: OpenConversation | null = null;
const refreshListeners = new Set<ChatPushListener>();

export function getOpenConversation(): OpenConversation | null {
  return openConversation;
}

export function setOpenConversation(next: OpenConversation | null): void {
  openConversation = next;
}

export function subscribeChatPushRefresh(listener: ChatPushListener): () => void {
  refreshListeners.add(listener);
  return () => {
    refreshListeners.delete(listener);
  };
}

export function emitChatPushRefresh(payload: ChatPushPayload): void {
  for (const listener of refreshListeners) listener(payload);
}

export function resetChatPushState(): void {
  openConversation = null;
  refreshListeners.clear();
}
