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

export type StaffSenderLike = {
  sender_kind?: string | null;
  sender_staff_name?: string | null;
  sender_name?: string | null;
};

/** Nome de quem escreveu pela escola. Sem `sender_staff_name` (backend antigo) = 'Escola'. */
export function staffMessageAuthorLabel(message: StaffSenderLike | null | undefined): string {
  const named = message?.sender_staff_name?.trim();
  if (named) return named;
  return 'Escola';
}

export function parentMessagesPath(studentId?: string | null, markRead = false): string {
  const query = new URLSearchParams();
  if (studentId) query.set('student_id', studentId);
  if (markRead) query.set('mark_read', 'true');
  const suffix = query.toString();
  return suffix ? `/api/parent/messages?${suffix}` : '/api/parent/messages';
}

export type StaffChatFilters = {
  search?: string | null;
  classId?: string | null;
  teacherUserId?: string | null;
};

export function staffConversationsPath(
  search?: string | null,
  filters?: StaffChatFilters | null,
): string {
  const query = new URLSearchParams();
  const needle = (filters?.search ?? search)?.trim();
  if (needle) query.set('search', needle);
  if (filters?.classId) query.set('class_id', filters.classId);
  if (filters?.teacherUserId) query.set('teacher_user_id', filters.teacherUserId);
  const suffix = query.toString();
  return suffix ? `/api/parent-messages?${suffix}` : '/api/parent-messages';
}

export function staffContactsPath(filters?: StaffChatFilters | null): string {
  const query = new URLSearchParams();
  if (filters?.classId) query.set('class_id', filters.classId);
  if (filters?.teacherUserId) query.set('teacher_user_id', filters.teacherUserId);
  const suffix = query.toString();
  return suffix ? `/api/parent-messages/contacts?${suffix}` : '/api/parent-messages/contacts';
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

export type StaffContact = {
  class_id: string | null;
  class_name: string | null;
  student_id: string;
  student_name: string;
  guardian_id: string;
  guardian_name: string;
  guardian_relationship: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function parseStaffContactsPayload(payload: unknown): StaffContact[] {
  const record = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record.contacts)
      ? record.contacts
      : [];

  const parsed: StaffContact[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item) continue;
    const studentId = asText(item.student_id);
    const guardianId = asText(item.guardian_id);
    if (!studentId || !guardianId) continue;
    parsed.push({
      class_id: asText(item.class_id),
      class_name: asText(item.class_name),
      student_id: studentId,
      student_name: asText(item.student_name) ?? 'Aluno',
      guardian_id: guardianId,
      guardian_name: asText(item.guardian_name) ?? 'Responsável',
      guardian_relationship: asText(item.guardian_relationship),
    });
  }
  return parsed;
}

export function filterStaffContacts(contacts: StaffContact[], query: string): StaffContact[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return contacts;
  return contacts.filter((item) =>
    [item.class_name, item.student_name, item.guardian_name, item.guardian_relationship]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
}

export type TeamTeacher = {
  user_id: string;
  name: string;
};

export function parseTeamTeachersPayload(payload: unknown): TeamTeacher[] {
  const record = asRecord(payload);
  const rows = Array.isArray(payload)
    ? payload
    : record && Array.isArray(record.teachers)
      ? record.teachers
      : record && Array.isArray(record.members)
        ? record.members
        : [];

  const parsed: TeamTeacher[] = [];
  for (const row of rows) {
    const item = asRecord(row);
    if (!item) continue;
    const userId = asText(item.user_id) ?? asText(item.id);
    if (!userId) continue;
    parsed.push({
      user_id: userId,
      name: asText(item.name) ?? asText(item.full_name) ?? 'Professor(a)',
    });
  }
  return parsed;
}

export function staffChatFiltersForRequest(input: {
  canViewAllConversations: boolean;
  classId?: string | null;
  teacherUserId?: string | null;
}): StaffChatFilters {
  return {
    classId: input.classId || null,
    teacherUserId: input.canViewAllConversations ? input.teacherUserId || null : null,
  };
}
