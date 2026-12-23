import { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { FileText, Paperclip } from 'lucide-react-native';

import { EmptyState, PrimaryButton } from '@/components/ui';
import { formatFileSize, isImageAttachment } from '@/lib/attachments';
import { canSendChatMessage, isGuardianChatMessage, staffMessageAuthorLabel } from '@/lib/chat';
import { readReceiptLabel } from '@/lib/read-receipt';
import type { AppMode } from '@/lib/session-model';
import type { PickedAttachment } from '@/services/attachments';
import { openChatAttachment } from '@/services/attachments';
import type { ChatMessage } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export function ChatThread({
  mode,
  messages,
  draft,
  onDraftChange,
  onSend,
  canSend,
  sending,
  pendingAttachment,
  onPickImage,
  onPickCamera,
  onPickDocument,
  onClearAttachment,
  placeholder,
  token,
  organizationId,
  refreshing,
  onRefresh,
  sendDisabledMessage,
  showStaffAuthor = false,
}: {
  mode: AppMode;
  messages: ChatMessage[];
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  canSend: boolean;
  sending?: boolean;
  pendingAttachment: PickedAttachment | null;
  onPickImage: () => void;
  onPickCamera: () => void;
  onPickDocument: () => void;
  onClearAttachment: () => void;
  placeholder: string;
  token?: string | null;
  organizationId?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  sendDisabledMessage?: string;
  showStaffAuthor?: boolean;
}) {
  const { colors } = useAppTheme();
  const [preview, setPreview] = useState<string | null>(null);
  const mineIsGuardian = mode === 'parent';

  const ordered = useMemo(() => messages, [messages]);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 10, paddingBottom: 16, flexGrow: 1 }}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} />
          ) : undefined
        }
      >
        {ordered.length === 0 ? (
          <EmptyState
            title="Nenhuma conversa ainda"
            detail={mode === 'parent' ? 'Quando a escola responder, as mensagens aparecem aqui.' : 'Envie a primeira mensagem para esta família.'}
          />
        ) : null}
        {ordered.map((message) => {
          const guardian = isGuardianChatMessage(message);
          const mine = mineIsGuardian ? guardian : !guardian;
          const receipt = readReceiptLabel({
            mode,
            sender_kind: message.sender_kind,
            read_by_parent_at: message.read_by_parent_at,
          });
          const image =
            isImageAttachment(message.attachment_mime_type, message.attachment_name) && message.attachment_url;
          const author =
            showStaffAuthor && !guardian ? staffMessageAuthorLabel(message) : null;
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
                gap: 8,
              }}
            >
              {author ? (
                <Text
                  style={{
                    color: mine ? colors.primaryForeground : colors.mutedForeground,
                    fontSize: 11.5,
                    fontWeight: '700',
                  }}
                >
                  {author}
                </Text>
              ) : null}
              {image ? (
                <Pressable onPress={() => setPreview(message.attachment_url ?? null)}>
                  <Image
                    source={{ uri: message.attachment_url ?? undefined }}
                    style={{ width: 210, height: 160, borderRadius: 12, backgroundColor: colors.muted }}
                  />
                </Pressable>
              ) : message.attachment_name || message.attachment_path ? (
                <Pressable
                  onPress={() =>
                    void openChatAttachment({
                      url: message.attachment_url,
                      filename: message.attachment_name,
                      mimeType: message.attachment_mime_type,
                      token,
                      organizationId,
                    })
                  }
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    padding: 8,
                    borderRadius: 12,
                    backgroundColor: mine ? 'rgba(255,255,255,0.16)' : colors.muted,
                  }}
                >
                  <FileText color={mine ? colors.primaryForeground : colors.foreground} size={18} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: mine ? colors.primaryForeground : colors.foreground, fontWeight: '700' }} numberOfLines={1}>
                      {message.attachment_name || 'Arquivo'}
                    </Text>
                    <Text style={{ color: mine ? colors.primaryForeground : colors.mutedForeground, fontSize: 11.5 }}>
                      {formatFileSize(message.attachment_size_bytes) || 'Toque para abrir'}
                    </Text>
                  </View>
                </Pressable>
              ) : null}
              {message.body ? (
                <Text style={{ color: mine ? colors.primaryForeground : colors.foreground }}>{message.body}</Text>
              ) : null}
              {receipt ? (
                <Text style={{ color: mine ? colors.primaryForeground : colors.mutedForeground, fontSize: 11, opacity: 0.85 }}>
                  {receipt}
                </Text>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      {canSend ? (
        <View style={{ gap: 8, paddingBottom: 12 }}>
          {pendingAttachment ? (
            <View
              style={{
                gap: 8,
                padding: 10,
                borderRadius: 12,
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              {isImageAttachment(pendingAttachment.mimeType, pendingAttachment.filename) ? (
                <Pressable onPress={() => setPreview(pendingAttachment.uri)}>
                  <Image
                    source={{ uri: pendingAttachment.uri }}
                    style={{ width: '100%', height: 160, borderRadius: 12, backgroundColor: colors.muted }}
                  />
                </Pressable>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Paperclip color={colors.primary} size={16} />
                <Text style={{ flex: 1, color: colors.foreground, fontWeight: '600' }} numberOfLines={1}>
                  {pendingAttachment.filename} · {formatFileSize(pendingAttachment.sizeBytes)}
                </Text>
                <Pressable onPress={onClearAttachment}>
                  <Text style={{ color: colors.destructive, fontWeight: '700' }}>Remover</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Pressable
              onPress={onPickImage}
              style={{
                width: 44,
                height: 44,
                borderRadius: 13,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Paperclip color={colors.foreground} size={18} />
            </Pressable>
            <Pressable onPress={onPickCamera} style={{ paddingHorizontal: 4 }}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Câmera</Text>
            </Pressable>
            <Pressable onPress={onPickDocument} style={{ paddingHorizontal: 4 }}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Arquivo</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={draft}
              onChangeText={onDraftChange}
              placeholder={placeholder}
              placeholderTextColor={colors.input}
              style={{
                flex: 1,
                minHeight: 48,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 14,
                paddingHorizontal: 12,
                color: colors.foreground,
                backgroundColor: colors.card,
              }}
            />
            <View style={{ width: 110 }}>
              <PrimaryButton
                label="Enviar"
                onPress={onSend}
                disabled={!canSendChatMessage(draft, Boolean(pendingAttachment))}
                loading={sending}
              />
            </View>
          </View>
        </View>
      ) : (
        <View
          style={{
            marginBottom: 12,
            padding: 14,
            borderRadius: 16,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>
            {sendDisabledMessage ?? 'Envio de mensagens desativado'}
          </Text>
          {sendDisabledMessage ? null : (
            <Text style={{ color: colors.mutedForeground, marginTop: 6 }}>
              Este vínculo não pode enviar mensagens agora. Fale com a secretaria se precisar desse acesso.
            </Text>
          )}
        </View>
      )}

      <Modal visible={Boolean(preview)} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.92)', alignItems: 'center', justifyContent: 'center', padding: 18 }}
          onPress={() => setPreview(null)}
        >
          {preview ? (
            <Image source={{ uri: preview }} style={{ width: '100%', height: '80%', resizeMode: 'contain' }} />
          ) : null}
        </Pressable>
      </Modal>
    </View>
  );
}
