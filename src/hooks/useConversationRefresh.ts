import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';

import {
  getOpenConversation,
  matchesOpenConversation,
  setOpenConversation,
  subscribeChatPushRefresh,
  type OpenConversation,
} from '@/lib/chatPush';
import { createConversationRefreshController } from '@/lib/conversationRefresh';

/** Recarrega a conversa ao abrir, ao voltar do background e quando chega push do fio aberto. */
export function useConversationRefresh(
  refresh: () => Promise<void> | void,
  enabled: boolean,
  conversation?: OpenConversation | null,
) {
  const refreshRef = useRef(refresh);
  const conversationRef = useRef(conversation);
  const focusedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState as AppStateStatus);
  const controllerRef = useRef<ReturnType<typeof createConversationRefreshController> | null>(null);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

  const controller = () => {
    if (!controllerRef.current) {
      controllerRef.current = createConversationRefreshController(() => refreshRef.current());
    }
    return controllerRef.current;
  };

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        return undefined;
      }
      const current = conversationRef.current ?? null;
      if (current) setOpenConversation(current);
      focusedRef.current = true;
      controller().onFocus();
      return () => {
        focusedRef.current = false;
        controller().onBlur();
        const open = getOpenConversation();
        if (
          current &&
          open &&
          open.organizationId === current.organizationId &&
          open.studentId === current.studentId &&
          open.guardianId === current.guardianId &&
          open.mode === current.mode
        ) {
          setOpenConversation(null);
        }
      };
    }, [enabled]),
  );

  useEffect(() => {
    if (!enabled) return undefined;
    const current = conversationRef.current ?? null;
    if (current && focusedRef.current) {
      setOpenConversation(current);
    }
    return undefined;
  }, [conversation, enabled]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const previous = appStateRef.current;
      appStateRef.current = next;
      if (enabled) controller().onAppState(next, previous);
    });
    return () => subscription.remove();
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    return subscribeChatPushRefresh((payload) => {
      const open = conversationRef.current ?? getOpenConversation();
      controller().onChatPush(matchesOpenConversation(payload, open));
    });
  }, [enabled]);
}
