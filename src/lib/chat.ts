export type ChatSenderKind = 'guardian' | 'school';

export type ChatMessageLike = {
  mine?: boolean;
  sender_kind?: string | null;
  sender_role?: string | null;
  student_id?: string | null;
  guardian_id?: string | null;
};

export type ChatAttachmentFields = {
  attachment_path?: string | null;
  attachment_name?: string | null;
  attachment_mime_type?: string | null;
  attachment_size_bytes?: number | null;
  attachment_url?: string | null;
};

export type ChatSendPayload = {
  body: string;
  student_id?: string;
  guardian_id?: string;
  attachment_path?: string;
  attachment_name?: string;
  attachment_mime_type?: string;
  attachment_size_bytes?: number;
};

/** Mensagem do responsável: `sender_kind === 'guardian'`, com fallback para `mine` em mocks. */
export function isGuardianChatMessage(message: ChatMessageLike): boolean {
  if (message.sender_kind === 'guardian') return true;
  if (message.sender_kind === 'school') return false;
  if (typeof message.mine === 'boolean') return message.mine;
  const role = (message.sender_role ?? '').toLowerCase();
  return role === 'guardian' || role === 'responsavel' || role === 'parent';
}

export function isSchoolChatMessage(message: ChatMessageLike): boolean {
  return !isGuardianChatMessage(message);
}

export function parentMessagesPath(studentId?: string | null, markRead = false): string {
  const query = new URLSearchParams();
  if (studentId) query.set('student_id', studentId);
  if (markRead) query.set('mark_read', 'true');
  const suffix = query.toString();
  return suffix ? `/api/parent/messages?${suffix}` : '/api/parent/messages';
}

export function staffConversationsPath(search?: string | null): string {
  const query = new URLSearchParams();
  if (search?.trim()) query.set('search', search.trim());
  const suffix = query.toString();
  return suffix ? `/api/parent-messages?${suffix}` : '/api/parent-messages';
}

export function staffThreadPath(studentId: string, guardianId: string): string {
  const query = new URLSearchParams({
    thread: '1',
    student_id: studentId,
    guardian_id: guardianId,
  });
  return `/api/parent-messages?${query.toString()}`;
}

export function parentMessageBody(
  body: string,
  studentId?: string | null,
  attachment?: ChatAttachmentFields | null,
): ChatSendPayload {
  const payload: ChatSendPayload = { body };
  if (studentId) payload.student_id = studentId;
  if (attachment?.attachment_path) payload.attachment_path = attachment.attachment_path;
  if (attachment?.attachment_name) payload.attachment_name = attachment.attachment_name;
  if (attachment?.attachment_mime_type) payload.attachment_mime_type = attachment.attachment_mime_type;
  if (typeof attachment?.attachment_size_bytes === 'number') {
    payload.attachment_size_bytes = attachment.attachment_size_bytes;
  }
  return payload;
}

export function staffMessageBody(
  body: string,
  studentId: string,
  guardianId: string,
  attachment?: ChatAttachmentFields | null,
): ChatSendPayload {
  return {
    ...parentMessageBody(body, studentId, attachment),
    guardian_id: guardianId,
  };
}

export function filterChatMessagesByStudent<T extends ChatMessageLike>(
  messages: T[],
  studentId?: string | null,
): T[] {
  if (!studentId) return messages;
  return messages.filter((message) => !message.student_id || message.student_id === studentId);
}

export function canSendChatMessage(body: string, hasAttachment: boolean): boolean {
  return Boolean(body.trim()) || hasAttachment;
}

export function conversationKey(studentId: string, guardianId: string): string {
  return `${guardianId}:${studentId}`;
}

export type StaffConversationLike = {
  student_id: string;
  guardian_id: string;
  student_name?: string | null;
  guardian_name?: string | null;
  class_name?: string | null;
  last_message?: string | null;
};

export function filterStaffConversations<T extends StaffConversationLike>(
  conversations: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return conversations;
  return conversations.filter((item) =>
    [item.student_name, item.guardian_name, item.class_name, item.last_message]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
}
