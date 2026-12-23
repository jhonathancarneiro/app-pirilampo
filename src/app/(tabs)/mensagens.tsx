import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatThread } from '@/components/ChatThread';
import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { useChatInboxRefresh } from '@/hooks/useChatInboxRefresh';
import { useConversationRefresh } from '@/hooks/useConversationRefresh';
import { runPullToRefresh } from '@/lib/conversationRefresh';
import { formatDateBR } from '@/lib/format';
import { pollOptionPercent } from '@/lib/polls';
import {
  fetchAnnouncements,
  fetchCirculars,
  fetchMessages,
  fetchPolls,
  markFeedRead,
  markParentMessagesRead,
  respondPoll,
  sendMessage,
  uploadParentAttachment,
  type Announcement,
  type ChatMessage,
  type Poll,
} from '@/services/api';
import { pickChatDocument, pickChatImage, type PickedAttachment } from '@/services/attachments';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function MessagesScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { canChat, activeChild, activeOrganization, token, contextEpoch, activeGuardian } = useAppState();
  const params = useLocalSearchParams<{ tab?: string | string[] }>();
  const requestedTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const guardianId = activeGuardian?.id ?? null;
  const [tabState, setTabState] = useState<'comunicados' | 'chat'>('comunicados');
  const tab = requestedTab === 'chat' || requestedTab === 'comunicados' ? requestedTab : tabState;
  const [refreshing, setRefreshing] = useState(false);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [circulars, setCirculars] = useState<Announcement[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<PickedAttachment | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setTab = (next: 'comunicados' | 'chat') => {
    setTabState(next);
    router.setParams({ tab: next });
  };

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
      setAnnouncements([]);
      setCirculars([]);
      setPolls([]);
      setMessages([]);
    }
    try {
      if (!organizationId && !studentId) return;
      const [anns, circs, pollRows, chat] = await Promise.all([
        fetchAnnouncements().catch(() => []),
        fetchCirculars().catch(() => []),
        fetchPolls().catch(() => []),
        fetchMessages(studentId, tab === 'chat').catch(() => []),
      ]);
      setAnnouncements(anns);
      setCirculars(circs);
      setPolls(pollRows);
      setMessages(chat);
      if (tab === 'chat' && studentId) {
        await markParentMessagesRead(studentId).catch(() => undefined);
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Não foi possível carregar as mensagens.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [organizationId, studentId, tab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  const openConversation = useMemo(
    () =>
      organizationId && studentId
        ? { organizationId, studentId, guardianId, mode: 'parent' as const }
        : null,
    [organizationId, studentId, guardianId],
  );

  useConversationRefresh(() => load(true), tab === 'chat' && Boolean(studentId), openConversation);
  useChatInboxRefresh(() => load(true), Boolean(organizationId || studentId));

  const onPullRefresh = () => {
    void runPullToRefresh(() => load(true), setRefreshing);
  };

  const openAnnouncement = async (item: Announcement, kind: 'announcement' | 'circular') => {
    setOpenId(item.id);
    try {
      await markFeedRead(kind, item.id);
    } catch {
      // leitura é complementar
    }
  };

  const vote = async (poll: Poll, optionId: string) => {
    try {
      await respondPoll(poll.id, optionId, activeChild?.student_id);
      await markFeedRead('poll', poll.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar o voto.');
    }
  };

  const attach = async (kind: 'library' | 'camera' | 'document') => {
    try {
      const picked =
        kind === 'document' ? await pickChatDocument() : await pickChatImage(kind);
      if (picked) setPending(picked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível anexar o arquivo.');
    }
  };

  const submitChat = async () => {
    if (!canChat || !studentId) return;
    if (!draft.trim() && !pending) return;
    setSending(true);
    setError(null);
    try {
      let attachment = null;
      if (pending) {
        attachment = await uploadParentAttachment({
          studentId,
          filename: pending.filename,
          mimeType: pending.mimeType,
          contentBase64: pending.contentBase64,
          sizeBytes: pending.sizeBytes,
        });
      }
      await sendMessage(draft.trim(), studentId, attachment);
      setDraft('');
      setPending(null);
      setMessages(await fetchMessages(studentId, true));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <View style={{ paddingHorizontal: 18, flex: 1 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'comunicados', label: 'Comunicados' },
            { id: 'chat', label: 'Chat' },
          ]}
        />
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive, marginTop: 8 }}>{error}</Text> : null}

        {tab === 'comunicados' ? (
          <ScrollView
            contentContainerStyle={{ paddingVertical: 14, gap: 12, paddingBottom: 28 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} />}
          >
            {polls.map((poll) => {
              const chosen = poll.my_responses?.[0]?.option_id;
              return (
                <Card key={poll.id}>
                  <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
                    <IconBadge name="poll" size="sm" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>Enquete</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                        {poll.due_date ? `Encerra em ${formatDateBR(poll.due_date)}` : 'Aberta'}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: colors.foreground, fontWeight: '600', marginBottom: 8 }}>{poll.title}</Text>
                  {poll.options.map((option) => {
                    const selected = chosen === option.id;
                    const percent = pollOptionPercent(option, poll.options, poll.total_votes);
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => vote(poll, option.id)}
                        style={{
                          marginTop: 8,
                          borderWidth: 1,
                          borderColor: selected ? colors.primary : colors.border,
                          borderRadius: 12,
                          padding: 10,
                          overflow: 'hidden',
                        }}
                      >
                        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${percent}%`, backgroundColor: colors.primarySoft }} />
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ color: selected ? colors.primary : colors.foreground, fontWeight: '600' }}>
                            {selected ? '✓ ' : ''}
                            {option.label}
                          </Text>
                          <Text style={{ color: colors.mutedForeground, fontVariant: ['tabular-nums'] }}>{percent}%</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </Card>
              );
            })}

            {[...circulars.map((item) => ({ item, kind: 'circular' as const })), ...announcements.map((item) => ({ item, kind: 'announcement' as const }))].map(({ item, kind }) => (
              <Pressable key={`${kind}:${item.id}`} onPress={() => openAnnouncement(item, kind)}>
                <Card>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="announcement" size="sm" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>{item.title}</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>
                        {kind === 'circular' ? 'Circular' : 'Comunicado'} · {formatDateBR(item.created_at)}
                      </Text>
                      {openId === item.id && item.body ? (
                        <Text style={{ color: colors.foreground, marginTop: 8, lineHeight: 20 }}>{item.body}</Text>
                      ) : null}
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))}

            {polls.length + announcements.length + circulars.length === 0 && !loading ? (
              <EmptyState title="Nenhum comunicado no momento" />
            ) : null}
          </ScrollView>
        ) : (
          <View style={{ flex: 1, paddingTop: 14 }}>
            <ChatThread
              mode="parent"
              messages={messages}
              draft={draft}
              onDraftChange={setDraft}
              onSend={() => void submitChat()}
              canSend={canChat}
              sending={sending}
              pendingAttachment={pending}
              onPickImage={() => void attach('library')}
              onPickCamera={() => void attach('camera')}
              onPickDocument={() => void attach('document')}
              onClearAttachment={() => setPending(null)}
              placeholder="Escrever para a escola"
              token={token}
              organizationId={organizationId}
              refreshing={refreshing}
              onRefresh={onPullRefresh}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
