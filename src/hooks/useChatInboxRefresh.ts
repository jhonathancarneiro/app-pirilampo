import { useEffect, useRef } from 'react';

import { subscribeChatPushRefresh } from '@/lib/chatPush';

/** Recarrega a lista de conversas ou a aba Mensagens quando chega um push de chat. */
export function useChatInboxRefresh(refresh: () => Promise<void> | void, enabled: boolean) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return undefined;
    return subscribeChatPushRefresh(() => {
      void refreshRef.current();
    });
  }, [enabled]);
}
