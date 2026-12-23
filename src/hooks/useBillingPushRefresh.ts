import { useEffect, useRef } from 'react';

import { subscribeBillingPushRefresh } from '@/lib/billingPush';

/** Recarrega cobranças quando chega um push `billing_reminder` com o app em primeiro plano. */
export function useBillingPushRefresh(refresh: () => Promise<void> | void, enabled: boolean) {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return undefined;
    return subscribeBillingPushRefresh(() => {
      void refreshRef.current();
    });
  }, [enabled]);
}
