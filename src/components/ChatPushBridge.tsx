import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { useAppState } from '@/context/AppState';
import {
  chatPushNavigation,
  emitChatPushRefresh,
  notificationData,
  parseChatPush,
  type ChatPushPayload,
} from '@/lib/chatPush';
import { hasParentAccess, hasStaffAccess } from '@/lib/mobile-me';

export function ChatPushBridge() {
  const router = useRouter();
  const app = useAppState();
  const appRef = useRef(app);
  const handledResponseId = useRef<string | null>(null);
  const pendingPayload = useRef<ChatPushPayload | null>(null);
  const pendingResponseId = useRef<string | null>(null);

  useEffect(() => {
    appRef.current = app;
  }, [app]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener((notification) => {
      const payload = parseChatPush(notificationData(notification));
      if (payload) emitChatPushRefresh(payload);
    });
    return () => received.remove();
  }, []);

  useEffect(() => {
    const navigateToChat = async (payload: ChatPushPayload) => {
      const current = appRef.current;
      const target = chatPushNavigation(payload, {
        hasParent: hasParentAccess(current.mobileMe),
        hasStaff: hasStaffAccess(current.mobileMe),
        currentMode: current.mode,
      });
      if (!target) return;
      emitChatPushRefresh(payload);
      try {
        if (current.mode !== target.mode) {
          await current.selectMode(target.mode);
        }
        if (target.mode === 'parent') {
          await current.selectChild(target.organizationId, target.studentId);
        } else {
          await current.selectOrganization(target.organizationId);
        }
        router.push(target.href);
      } catch {
        // A navegação do push é complementar; a conversa continua acessível pelas abas.
      } finally {
        try {
          await Notifications.clearLastNotificationResponseAsync();
        } catch {
          // ignore
        }
      }
    };

    const handleResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const payload = parseChatPush(notificationData(response.notification));
      if (!payload) return;
      const responseId = response.notification.request.identifier;
      if (handledResponseId.current === responseId) return;
      const current = appRef.current;
      if (!current.ready || !current.token) {
        pendingPayload.current = payload;
        pendingResponseId.current = responseId;
        return;
      }
      handledResponseId.current = responseId;
      pendingPayload.current = null;
      pendingResponseId.current = null;
      void navigateToChat(payload);
    };

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleResponse(response);
    });

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => handleResponse(response))
      .catch(() => undefined);

    return () => subscription.remove();
  }, [router]);

  useEffect(() => {
    if (!app.ready || !app.token || !pendingPayload.current) return;
    const payload = pendingPayload.current;
    const responseId = pendingResponseId.current;
    pendingPayload.current = null;
    pendingResponseId.current = null;
    if (responseId) handledResponseId.current = responseId;
    const current = appRef.current;
    const target = chatPushNavigation(payload, {
      hasParent: hasParentAccess(current.mobileMe),
      hasStaff: hasStaffAccess(current.mobileMe),
      currentMode: current.mode,
    });
    if (!target) return;
    emitChatPushRefresh(payload);
    void (async () => {
      try {
        if (current.mode !== target.mode) await current.selectMode(target.mode);
        if (target.mode === 'parent') {
          await current.selectChild(target.organizationId, target.studentId);
        } else {
          await current.selectOrganization(target.organizationId);
        }
        router.push(target.href);
      } catch {
        // ignore
      }
    })();
  }, [app.ready, app.token, app.mode, app.mobileMe, router]);

  return null;
}
