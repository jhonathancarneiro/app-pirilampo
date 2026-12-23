import { useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatThread } from '@/components/ChatThread';
import { useAppState } from '@/context/AppState';
import { useConversationRefresh } from '@/hooks/useConversationRefresh';
import { runPullToRefresh } from '@/lib/conversationRefresh';
import { isMessagingSendDisabledError } from '@/lib/staff-access';
import {
  ApiError,
  fetchStaffThread,
  sendStaffMessage,
  uploadStaffAttachment,
  type ChatMessage,
} from '@/services/api';
import { pickChatDocument, pickChatImage, type PickedAttachment } from '@/services/attachments';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffThreadScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    student_id?: string;
    guardian_id?: string;
    student_name?: string;
    guardian_name?: string;
  }>();
  const studentId = Array.isArray(params.student_id) ? params.student_id[0] : params.student_id;
  const guardianId = Array.isArray(params.guardian_id) ? params.guardian_id[0] : params.guardian_id;
  const { token, activeOrganization, canChat, canSendMessages } = useAppState();
  const [sendDisabled, setSendDisabled] = useState(false);
  const organizationId = activeOrganization?.id ?? null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<PickedAttachment | null>(null);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!studentId || !guardianId) return;
    try {
      setMessages(await fetchStaffThread(studentId, guardianId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar a conversa.');
    }
  }, [studentId, guardianId]);

  const openConversation = useMemo(
    () =>
      studentId && guardianId && organizationId
        ? {
            organizationId,
            studentId,
            guardianId,
            mode: 'staff' as const,
          }
        : null,
    [studentId, guardianId, organizationId],
  );

  useConversationRefresh(load, Boolean(studentId && guardianId), openConversation);

  const onPullRefresh = () => {
    void runPullToRefresh(load, setRefreshing);
  };

  const attach = async (kind: 'library' | 'camera' | 'document') => {
    try {
      const picked = kind === 'document' ? await pickChatDocument() : await pickChatImage(kind);
      if (picked) setPending(picked);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível anexar o arquivo.');
    }
  };

  const submit = async () => {
    if (!studentId || !guardianId || !canChat || !canSendMessages || sendDisabled) return;
    if (!draft.trim() && !pending) return;
    setSending(true);
    setError(null);
    try {
      let attachment = null;
      if (pending) {
        attachment = await uploadStaffAttachment({
          studentId,
          guardianId,
          filename: pending.filename,
          mimeType: pending.mimeType,
          contentBase64: pending.contentBase64,
          sizeBytes: pending.sizeBytes,
        });
      }
      await sendStaffMessage(draft.trim(), studentId, guardianId, attachment);
      setDraft('');
      setPending(null);
      await load();
    } catch (err) {
      if (err instanceof ApiError && isMessagingSendDisabledError(err)) {
        setSendDisabled(true);
        setError('Envio de mensagens desativado para o seu perfil');
        return;
      }
      setError(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Voltar</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.foreground, fontWeight: '800' }} numberOfLines={1}>
            {params.student_name || 'Conversa'}
          </Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 12 }} numberOfLines={1}>
            {params.guardian_name || 'Responsável'}
          </Text>
        </View>
      </View>
      {error ? <Text style={{ color: colors.destructive, paddingHorizontal: 18 }}>{error}</Text> : null}
      <View style={{ flex: 1, paddingHorizontal: 18 }}>
        <ChatThread
          mode="staff"
          messages={messages}
          draft={draft}
          onDraftChange={setDraft}
          onSend={() => void submit()}
          canSend={canChat && canSendMessages && !sendDisabled}
          sendDisabledMessage="Envio de mensagens desativado para o seu perfil"
          showStaffAuthor
          sending={sending}
          pendingAttachment={pending}
          onPickImage={() => void attach('library')}
          onPickCamera={() => void attach('camera')}
          onPickDocument={() => void attach('document')}
          onClearAttachment={() => setPending(null)}
          placeholder="Escrever para a família"
          token={token}
          organizationId={activeOrganization?.id}
          refreshing={refreshing}
          onRefresh={onPullRefresh}
        />
      </View>
    </SafeAreaView>
  );
}
