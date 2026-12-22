import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { isGuardianChatMessage } from '@/lib/chat';
import { formatDateBR } from '@/lib/format';
import { pollOptionPercent } from '@/lib/polls';
import {
  fetchAnnouncements,
  fetchCirculars,
  fetchMessages,
  fetchPolls,
  markFeedRead,
  respondPoll,
  sendMessage,
  type Announcement,
  type ChatMessage,
  type Poll,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function MessagesScreen() {
  const { colors } = useAppTheme();
  const { canChat, activeChild, activeOrganization } = useAppState();
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const [tab, setTab] = useState<'comunicados' | 'chat'>('comunicados');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [circulars, setCirculars] = useState<Announcement[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAnnouncements([]);
    setCirculars([]);
    setPolls([]);
    setMessages([]);
    try {
      if (!organizationId && !studentId) return;
      const [anns, circs, pollRows, chat] = await Promise.all([
        fetchAnnouncements().catch(() => []),
        fetchCirculars().catch(() => []),
        fetchPolls().catch(() => []),
        fetchMessages(studentId).catch(() => []),
      ]);
      setAnnouncements(anns);
      setCirculars(circs);
      setPolls(pollRows);
      setMessages(chat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as mensagens.');
    } finally {
      setLoading(false);
    }
  }, [organizationId, studentId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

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

  const submitChat = async () => {
    if (!draft.trim() || !canChat) return;
    try {
      await sendMessage(draft.trim(), studentId);
      setDraft('');
      setMessages(await fetchMessages(studentId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem.');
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
          <ScrollView contentContainerStyle={{ paddingVertical: 14, gap: 12, paddingBottom: 28 }}>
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
                    const percent = pollOptionPercent(option, poll.options);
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
            <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
              {messages.length === 0 ? <EmptyState title="Nenhuma conversa ainda" detail="Quando a escola responder, as mensagens aparecem aqui." /> : null}
              {messages.map((message) => {
                const mine = isGuardianChatMessage(message);
                return (
                  <View
                    key={message.id}
                    style={{
                      alignSelf: mine ? 'flex-end' : 'flex-start',
                      backgroundColor: mine ? colors.primary : colors.card,
                      borderRadius: 14,
                      padding: 12,
                      maxWidth: '86%',
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ color: mine ? colors.primaryForeground : colors.foreground }}>{message.body}</Text>
                  </View>
                );
              })}
            </ScrollView>
            {canChat ? (
              <View style={{ flexDirection: 'row', gap: 8, paddingBottom: 12 }}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Escrever para a escola"
                  placeholderTextColor={colors.input}
                  style={{
                    flex: 1,
                    height: 48,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    color: colors.foreground,
                    backgroundColor: colors.card,
                  }}
                />
                <View style={{ width: 110 }}>
                  <PrimaryButton label="Enviar" onPress={submitChat} />
                </View>
              </View>
            ) : (
              <Card style={{ marginBottom: 12 }}>
                <Text style={{ color: colors.foreground, fontWeight: '700' }}>Envio de mensagens desativado</Text>
                <Text style={{ color: colors.mutedForeground, marginTop: 6 }}>
                  A escola não habilitou o recebimento de mensagens para este vínculo. Fale com a secretaria se precisar desse acesso.
                </Text>
              </Card>
            )}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
