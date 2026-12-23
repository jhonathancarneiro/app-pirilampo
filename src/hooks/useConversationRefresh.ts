import { useCallback, useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from 'expo-router';

const POLL_MS = 5000;

/** Polling leve enquanto a conversa está em foco; recarrega ao voltar do background. */
export function useConversationRefresh(refresh: () => Promise<void> | void, enabled: boolean) {
  const refreshRef = useRef(refresh);
  const focusedRef = useRef(false);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState as AppStateStatus);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  const run = useCallback(() => {
    void refreshRef.current();
  }, []);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      if (!enabled) {
        return () => {
          focusedRef.current = false;
        };
      }
      run();
      const timer = setInterval(() => {
        if (focusedRef.current && appStateRef.current === 'active') run();
      }, POLL_MS);
      return () => {
        focusedRef.current = false;
        clearInterval(timer);
      };
    }, [enabled, run]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      const wasBackground = appStateRef.current !== 'active';
      appStateRef.current = next;
      if (next === 'active' && wasBackground && focusedRef.current && enabled) {
        run();
      }
    });
    return () => subscription.remove();
  }, [enabled, run]);
}
