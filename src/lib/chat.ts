export type ChatSenderKind = 'guardian' | 'school';

export type ChatMessageLike = {
  mine?: boolean;
  sender_kind?: string | null;
  sender_role?: string | null;
  student_id?: string | null;
};

/** Mensagem do responsável: `sender_kind === 'guardian'`, com fallback para `mine` em mocks. */
export function isGuardianChatMessage(message: ChatMessageLike): boolean {
  if (message.sender_kind === 'guardian') return true;
  if (message.sender_kind === 'school') return false;
  if (typeof message.mine === 'boolean') return message.mine;
  const role = (message.sender_role ?? '').toLowerCase();
  return role === 'guardian' || role === 'responsavel' || role === 'parent';
}

export function parentMessagesPath(studentId?: string | null): string {
  if (!studentId) return '/api/parent/messages';
  return `/api/parent/messages?student_id=${encodeURIComponent(studentId)}`;
}

export function parentMessageBody(body: string, studentId?: string | null): { body: string; student_id?: string } {
  const payload: { body: string; student_id?: string } = { body };
  if (studentId) payload.student_id = studentId;
  return payload;
}

export function filterChatMessagesByStudent<T extends ChatMessageLike>(
  messages: T[],
  studentId?: string | null,
): T[] {
  if (!studentId) return messages;
  return messages.filter((message) => !message.student_id || message.student_id === studentId);
}
