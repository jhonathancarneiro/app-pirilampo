export type ConversationRefreshController = {
  onFocus: () => void;
  onBlur: () => void;
  onAppState: (next: string, previous: string) => void;
  onChatPush: (matchesOpenConversation: boolean) => void;
  onPullToRefresh: () => Promise<void>;
  isFocused: () => boolean;
};

/** Atualiza a conversa ao abrir, ao voltar do segundo plano e no push — sem intervalo. */
export function createConversationRefreshController(
  refresh: () => Promise<void> | void,
): ConversationRefreshController {
  let focused = false;

  const run = () => {
    void refresh();
  };

  return {
    onFocus() {
      focused = true;
      run();
    },
    onBlur() {
      focused = false;
    },
    onAppState(next, previous) {
      const wasBackground = previous !== 'active';
      if (next === 'active' && wasBackground && focused) run();
    },
    onChatPush(matchesOpenConversation) {
      if (matchesOpenConversation && focused) run();
    },
    async onPullToRefresh() {
      await refresh();
    },
    isFocused() {
      return focused;
    },
  };
}

export async function runPullToRefresh(
  load: () => Promise<void> | void,
  setRefreshing: (value: boolean) => void,
): Promise<void> {
  setRefreshing(true);
  try {
    await load();
  } finally {
    setRefreshing(false);
  }
}
