import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { useAppState } from '@/context/AppState';
import {
  billingPushNavigation,
  emitBillingPushRefresh,
  parseBillingPush,
  type BillingPushPayload,
} from '@/lib/billingPush';
import {
  chatPushNavigation,
  emitChatPushRefresh,
  notificationData,
  parseChatPush,
  type ChatPushPayload,
} from '@/lib/chatPush';
import { hasParentAccess, hasStaffAccess } from '@/lib/mobile-me';

type PendingPush =
  | { kind: 'chat'; payload: ChatPushPayload }
  | { kind: 'billing'; payload: BillingPushPayload };

function parseIncomingPush(notification: unknown): PendingPush | null {
  const data = notificationData(notification);
  const chat = parseChatPush(data);
  if (chat) return { kind: 'chat', payload: chat };
  const billing = parseBillingPush(data);
  if (billing) return { kind: 'billing', payload: billing };
  return null;
}

export function ChatPushBridge() {
  const router = useRouter();
  const app = useAppState();
  const appRef = useRef(app);
  const handledResponseId = useRef<string | null>(null);
  const pendingPush = useRef<PendingPush | null>(null);
  const pendingResponseId = useRef<string | null>(null);

  useEffect(() => {
    appRef.current = app;
  }, [app]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener((notification) => {
      const incoming = parseIncomingPush(notification);
      if (!incoming) return;
      if (incoming.kind === 'chat') emitChatPushRefresh(incoming.payload);
      else emitBillingPushRefresh(incoming.payload);
    });
    return () => received.remove();
  }, []);

  useEffect(() => {
    const navigateFromPush = async (incoming: PendingPush) => {
      const current = appRef.current;
      try {
        if (incoming.kind === 'chat') {
          const target = chatPushNavigation(incoming.payload, {
            hasParent: hasParentAccess(current.mobileMe),
            hasStaff: hasStaffAccess(current.mobileMe),
            currentMode: current.mode,
          });
          if (!target) return;
          emitChatPushRefresh(incoming.payload);
          if (current.mode !== target.mode) {
            await current.selectMode(target.mode);
          }
          if (target.mode === 'parent') {
            await current.selectChild(target.organizationId, target.studentId);
          } else {
            await current.selectOrganization(target.organizationId);
          }
          router.push(target.href);
          return;
        }

        const target = billingPushNavigation(incoming.payload, {
          hasParent: hasParentAccess(current.mobileMe),
          currentMode: current.mode,
        });
        if (!target) return;
        emitBillingPushRefresh(incoming.payload);
        if (current.mode !== target.mode) {
          await current.selectMode(target.mode);
        }
        await current.selectChild(target.organizationId, target.studentId);
        router.push(target.href);
      } catch {
        // A navegação do push é complementar; a tela continua acessível pelas abas.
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
      const incoming = parseIncomingPush(response.notification);
      if (!incoming) return;
      const responseId = response.notification.request.identifier;
      if (handledResponseId.current === responseId) return;
      const current = appRef.current;
      if (!current.ready || !current.token) {
        pendingPush.current = incoming;
        pendingResponseId.current = responseId;
        return;
      }
      handledResponseId.current = responseId;
      pendingPush.current = null;
      pendingResponseId.current = null;
      void navigateFromPush(incoming);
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
    if (!app.ready || !app.token || !pendingPush.current) return;
    const incoming = pendingPush.current;
    const responseId = pendingResponseId.current;
    pendingPush.current = null;
    pendingResponseId.current = null;
    if (responseId) handledResponseId.current = responseId;
    const current = appRef.current;
    void (async () => {
      try {
        if (incoming.kind === 'chat') {
          const target = chatPushNavigation(incoming.payload, {
            hasParent: hasParentAccess(current.mobileMe),
            hasStaff: hasStaffAccess(current.mobileMe),
            currentMode: current.mode,
          });
          if (!target) return;
          emitChatPushRefresh(incoming.payload);
          if (current.mode !== target.mode) await current.selectMode(target.mode);
          if (target.mode === 'parent') {
            await current.selectChild(target.organizationId, target.studentId);
          } else {
            await current.selectOrganization(target.organizationId);
          }
          router.push(target.href);
          return;
        }

        const target = billingPushNavigation(incoming.payload, {
          hasParent: hasParentAccess(current.mobileMe),
          currentMode: current.mode,
        });
        if (!target) return;
        emitBillingPushRefresh(incoming.payload);
        if (current.mode !== target.mode) await current.selectMode(target.mode);
        await current.selectChild(target.organizationId, target.studentId);
        router.push(target.href);
      } catch {
        // ignore
      }
    })();
  }, [app.ready, app.token, app.mode, app.mobileMe, router]);

  return null;
}
