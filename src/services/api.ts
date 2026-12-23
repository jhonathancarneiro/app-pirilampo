import { apiBaseUrl, buildApiHeaders } from '@/lib/api-headers';
import type { BillingPayload } from '@/lib/billing';
import {
  filterChatMessagesByStudent,
  parentMessageBody,
  parentMessagesPath,
  staffConversationsPath,
  staffMessageBody,
  staffThreadPath,
  type ChatAttachmentFields,
} from '@/lib/chat';
import {
  mobileMeFromAuthAndParent,
  normalizeMobileMe,
  type MobileMeResponse,
} from '@/lib/mobile-me';
import { mergeOrganization, organizationFromParentMe } from '@/lib/parent-org';
import { normalizePoll } from '@/lib/polls';
import { normalizePushPreferences, type PushPreferences } from '@/lib/push-preferences';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export type Organization = {
  id: string;
  name: string;
  slug?: string | null;
  logo_url?: string | null;
  role?: string | null;
  enabled_modules?: string[] | null;
};

export type Child = {
  student_id: string;
  name: string | null;
  grade?: string | null;
  status?: string | null;
  photo_url?: string | null;
  class_name?: string | null;
  organization_id: string;
  organization_name?: string | null;
  is_financial_responsible: boolean;
  is_academic_responsible: boolean;
  is_legal_guardian: boolean;
  can_receive_messages: boolean;
};

export type ParentMe = {
  user: { id: string; email: string | null };
  organization_id: string;
  organization?: Organization | null;
  role: string;
  enabled_modules: string[];
  features: {
    announcements: boolean;
    academic: boolean;
    agenda: boolean;
    finance: boolean;
  };
  guardian: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
  children: Child[];
  organizations: Organization[];
};

export type DailyAgendaEntry = {
  id: string;
  student_id: string;
  class_id?: string | null;
  recorded_date: string;
  feeding?: string | null;
  sleep?: string | null;
  hygiene?: string | null;
  parent_note?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type Announcement = {
  id: string;
  title: string;
  body?: string | null;
  kind?: string | null;
  audience?: string | null;
  class_id?: string | null;
  created_at?: string | null;
  scheduled_at?: string | null;
  read?: boolean;
};

export type PollOption = {
  id: string;
  poll_id?: string;
  label: string;
  sort_order?: number | null;
  votes?: number | null;
  vote_count?: number | null;
  percent?: number | null;
};

export type Poll = {
  id: string;
  title: string;
  description?: string | null;
  due_date?: string | null;
  active?: boolean;
  total_votes?: number | null;
  options: PollOption[];
  my_responses?: { option_id: string; student_id?: string | null }[];
};

export type TaskItem = {
  id: string;
  title: string;
  description?: string | null;
  due_date?: string | null;
  subject_name?: string | null;
  status?: string | null;
  completed?: boolean | null;
};

export type OccurrenceItem = {
  id: string;
  type?: string | null;
  title: string;
  description?: string | null;
  occurred_at?: string | null;
};

export type ReportCard = {
  periods: { id: string; name: string; school_year_id?: string | null }[];
  grades: {
    id: string;
    grading_period_id: string;
    score: number | string | null;
    subject?: { id: string; name: string } | { id: string; name: string }[] | null;
  }[];
  attendance_percent?: number | null;
  average?: number | null;
};

export type ChatMessage = {
  id: string;
  body: string;
  created_at?: string | null;
  sender_role?: string | null;
  sender_kind?: 'guardian' | 'school' | string | null;
  sender_name?: string | null;
  student_id?: string | null;
  guardian_id?: string | null;
  mine?: boolean;
  read_by_parent_at?: string | null;
  attachment_path?: string | null;
  attachment_name?: string | null;
  attachment_mime_type?: string | null;
  attachment_size_bytes?: number | null;
  attachment_url?: string | null;
};

export type StaffConversation = {
  guardian_id: string;
  student_id: string;
  guardian_name: string;
  student_name: string;
  class_name?: string | null;
  last_message?: string | null;
  last_message_at?: string | null;
  last_sender_kind?: string | null;
  message_count?: number | null;
};

export type StaffClass = {
  id: string;
  name: string;
  grade?: string | null;
};

export type StaffStudent = {
  id: string;
  name: string;
  class_id?: string | null;
  class_name?: string | null;
  photo_url?: string | null;
};

export type StaffAttendanceRow = {
  id?: string | null;
  student_id: string;
  class_id?: string | null;
  recorded_date?: string | null;
  status: string;
  notes?: string | null;
};

export type StaffOccurrence = {
  id: string;
  type?: string | null;
  title: string;
  description?: string | null;
  occurred_at?: string | null;
  student_id?: string | null;
  class_id?: string | null;
  student_name?: string | null;
  visible_to_guardian?: boolean | null;
};

export type UploadedAttachment = {
  attachment_path: string;
  attachment_name: string;
  attachment_mime_type: string;
  attachment_size_bytes: number;
  attachment_url?: string | null;
};

export type UnreadCounts = {
  announcements: number;
  circulars: number;
  polls: number;
  homework: number;
  diary: number;
  calendar: number;
  messages: number;
  total: number;
};

type RequestOptions = {
  method?: string;
  body?: unknown;
  organizationId?: string | null;
  token?: string | null;
  raw?: boolean;
};

let runtimeToken: string | null = null;
let runtimeOrganizationId: string | null = null;

export function setApiSession(token: string | null, organizationId: string | null) {
  runtimeToken = token;
  runtimeOrganizationId = organizationId;
}

export function getApiBaseUrl(): string {
  return apiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
}

async function parseError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; message?: string };
    return data.error || data.message || `Erro ${response.status}`;
  } catch {
    return `Erro ${response.status}`;
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.token === undefined ? runtimeToken : options.token;
  const organizationId =
    options.organizationId === undefined ? runtimeOrganizationId : options.organizationId;
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method: options.method ?? 'GET',
    headers: buildApiHeaders({
      token,
      organizationId,
      json: options.body !== undefined,
    }),
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }

  if (options.raw) {
    return response as unknown as T;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['items', 'data', 'results', 'messages', 'children']) {
      if (Array.isArray(record[key])) return record[key] as T[];
    }
  }
  return [];
}

function extractToken(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const direct = record.token ?? record.access_token ?? record.accessToken;
  if (typeof direct === 'string' && direct) return direct;
  const session = record.session;
  if (session && typeof session === 'object') {
    const nested = (session as Record<string, unknown>).access_token;
    if (typeof nested === 'string' && nested) return nested;
  }
  return null;
}

async function loginWithBackend(email: string, password: string): Promise<string | null> {
  const response = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: buildApiHeaders({ json: true }),
    body: JSON.stringify({ email, password }),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new ApiError(await parseError(response), response.status);
  }
  const payload = await response.json();
  const token = extractToken(payload);
  if (!token) throw new ApiError('O servidor não devolveu um token de sessão.', 500);
  return token;
}

async function loginWithSupabase(email: string, password: string): Promise<string> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) {
    throw new ApiError(
      'Login indisponível: configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY, ou publique POST /api/auth/login no backend.',
      503,
    );
  }
  const response = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anon,
      Authorization: `Bearer ${anon}`,
    },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new ApiError('E-mail ou senha inválidos. Confira os dados e tente de novo.', 401);
  }
  const payload = await response.json();
  const token = extractToken(payload);
  if (!token) throw new ApiError('Não foi possível iniciar a sessão.', 500);
  return token;
}

export async function login(email: string, password: string): Promise<string> {
  const backendToken = await loginWithBackend(email, password);
  if (backendToken) return backendToken;
  return loginWithSupabase(email, password);
}

export async function fetchAuthMe(token: string): Promise<{
  user: { id: string; email: string | null };
  organizations: Organization[];
}> {
  const payload = await apiRequest<{
    user?: { id?: string; email?: string | null };
    organizations?: Organization[];
  }>('/api/auth/me', {
    token,
    organizationId: null,
  });
  return {
    user: {
      id: payload.user?.id ?? '',
      email: payload.user?.email ?? null,
    },
    organizations: payload.organizations ?? [],
  };
}

export async function fetchAuthOrganizations(token: string): Promise<Organization[]> {
  const payload = await fetchAuthMe(token);
  return payload.organizations.filter((org) => !org.role || org.role === 'responsavel');
}

function mapChild(raw: Record<string, unknown>, organization: Organization): Child {
  return {
    student_id: String(raw.student_id ?? raw.id ?? ''),
    name: (raw.name as string | null) ?? null,
    grade: (raw.grade as string | null) ?? null,
    status: (raw.status as string | null) ?? null,
    photo_url: (raw.photo_url as string | null) ?? (raw.avatar_url as string | null) ?? null,
    class_name: (raw.class_name as string | null) ?? (raw.grade as string | null) ?? null,
    organization_id: organization.id,
    organization_name: organization.name,
    is_financial_responsible: Boolean(raw.is_financial_responsible),
    is_academic_responsible: Boolean(raw.is_academic_responsible),
    is_legal_guardian: Boolean(raw.is_legal_guardian),
    can_receive_messages: raw.can_receive_messages !== false,
  };
}

export async function fetchParentProfile(token: string): Promise<ParentMe> {
  let organizations: Organization[] = [];
  try {
    organizations = await fetchAuthOrganizations(token);
  } catch {
    organizations = [];
  }

  const profiles: ParentMe[] = [];
  const targets = organizations.length > 0 ? organizations : [{ id: '', name: 'Escola' }];

  for (const organization of targets) {
    try {
      const me = await apiRequest<Record<string, unknown>>('/api/parent/me', {
        token,
        organizationId: organization.id || null,
      });
      const orgFromMe = Array.isArray(me.organizations) ? (me.organizations as Organization[]) : [];
      for (const item of orgFromMe) {
        organizations = mergeOrganization(organizations, item);
      }
      const org = organizationFromParentMe(me, organization) as Organization;
      organizations = mergeOrganization(organizations, org);
      const children = asArray<Record<string, unknown>>(me.children).map((child) => {
        const childOrgId = typeof child.organization_id === 'string' ? child.organization_id : org.id;
        const childOrg = organizations.find((item) => item.id === childOrgId) ?? org;
        return mapChild(child, childOrg);
      });
      profiles.push({
        user: (me.user as ParentMe['user']) ?? { id: '', email: null },
        organization_id: org.id,
        role: String(me.role ?? 'responsavel'),
        enabled_modules: Array.isArray(me.enabled_modules) ? (me.enabled_modules as string[]) : [],
        features: (me.features as ParentMe['features']) ?? {
          announcements: true,
          academic: true,
          agenda: true,
          finance: true,
        },
        guardian: (me.guardian as ParentMe['guardian']) ?? {
          id: '',
          name: null,
          email: null,
          phone: null,
        },
        children,
        organizations,
        organization: org,
      });
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 400)) {
        continue;
      }
      throw error;
    }
  }

  if (profiles.length === 0) {
    throw new ApiError('Nenhuma escola vinculada a este responsável.', 403);
  }

  const children = profiles.flatMap((profile) => profile.children);
  const primary = profiles[0]!;
  return {
    ...primary,
    organizations: organizations.length > 0 ? organizations : primary.organizations,
    children,
  };
}

export async function fetchDailyAgenda(studentId: string, date?: string): Promise<DailyAgendaEntry[]> {
  const query = new URLSearchParams();
  if (studentId) query.set('student_id', studentId);
  if (date) query.set('date', date);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  try {
    const payload = await apiRequest<unknown>(`/api/parent/daily-agenda${suffix}`);
    const rows = asArray<DailyAgendaEntry>(payload);
    return studentId ? rows.filter((row) => row.student_id === studentId) : rows;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && studentId) {
      const payload = await apiRequest<unknown>(
        `/api/parent/children/${studentId}/daily-agenda${date ? `?date=${date}` : ''}`,
      );
      return asArray<DailyAgendaEntry>(payload);
    }
    throw error;
  }
}

export async function fetchAnnouncements(): Promise<Announcement[]> {
  return asArray<Announcement>(await apiRequest('/api/parent/announcements'));
}

export async function fetchCirculars(): Promise<Announcement[]> {
  return asArray<Announcement>(await apiRequest('/api/parent/circulars'));
}

export async function fetchPolls(): Promise<Poll[]> {
  return asArray<Poll>(await apiRequest('/api/parent/polls')).map((poll) => {
    const sourceOptions = poll.options ?? [];
    const normalized = normalizePoll({ ...poll, options: sourceOptions });
    return {
      ...poll,
      ...normalized,
      options: normalized.options.map((option, index) => ({
        ...sourceOptions[index],
        ...option,
        id: sourceOptions[index]?.id ?? String(index),
        label: sourceOptions[index]?.label ?? '',
      })),
    };
  });
}

export async function respondPoll(pollId: string, optionId: string, studentId?: string | null) {
  return apiRequest(`/api/parent/polls/${pollId}/respond`, {
    method: 'POST',
    body: { option_id: optionId, student_id: studentId ?? undefined },
  });
}

export async function markFeedRead(feedType: string, feedId: string) {
  return apiRequest('/api/parent/feed-read', {
    method: 'POST',
    body: { feed_type: feedType, feed_id: feedId },
  });
}

export async function fetchUnreadCounts(): Promise<UnreadCounts> {
  const payload = await apiRequest<Partial<UnreadCounts>>('/api/parent/unread-counts');
  const announcements = payload.announcements ?? 0;
  const circulars = payload.circulars ?? 0;
  const polls = payload.polls ?? 0;
  const homework = payload.homework ?? 0;
  const diary = payload.diary ?? 0;
  const calendar = payload.calendar ?? 0;
  const messages = payload.messages ?? 0;
  return {
    announcements,
    circulars,
    polls,
    homework,
    diary,
    calendar,
    messages,
    total: payload.total ?? announcements + circulars + polls + homework + diary + calendar + messages,
  };
}

export async function fetchTasks(studentId: string): Promise<TaskItem[]> {
  try {
    const payload = await apiRequest<unknown>(`/api/parent/tasks?student_id=${encodeURIComponent(studentId)}`);
    return asArray<TaskItem>(payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return asArray<TaskItem>(await apiRequest(`/api/parent/children/${studentId}/tasks`));
    }
    throw error;
  }
}

export async function fetchOccurrences(studentId: string): Promise<OccurrenceItem[]> {
  try {
    const payload = await apiRequest<unknown>(
      `/api/parent/occurrences?student_id=${encodeURIComponent(studentId)}`,
    );
    return asArray<OccurrenceItem>(payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return asArray<OccurrenceItem>(await apiRequest(`/api/parent/children/${studentId}/occurrences`));
    }
    throw error;
  }
}

export async function fetchReportCard(studentId: string): Promise<ReportCard> {
  return apiRequest<ReportCard>(`/api/parent/children/${studentId}/report-card`);
}

export function reportCardPdfUrl(studentId: string): string {
  return `${getApiBaseUrl()}/api/parent/children/${studentId}/report-card/pdf`;
}

export async function fetchBilling(): Promise<BillingPayload> {
  return apiRequest<BillingPayload>('/api/parent/billing');
}

export async function fetchMessages(studentId?: string | null, markRead = false): Promise<ChatMessage[]> {
  try {
    const rows = asArray<ChatMessage>(await apiRequest(parentMessagesPath(studentId, markRead)));
    return filterChatMessagesByStudent(rows, studentId);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
}

export async function markParentMessagesRead(studentId: string): Promise<void> {
  try {
    await apiRequest('/api/parent/messages/mark-read', {
      method: 'POST',
      body: { student_id: studentId },
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return;
    throw error;
  }
}

export async function sendMessage(
  body: string,
  studentId?: string | null,
  attachment?: ChatAttachmentFields | null,
): Promise<ChatMessage | void> {
  return apiRequest('/api/parent/messages', {
    method: 'POST',
    body: parentMessageBody(body, studentId, attachment),
  });
}

function mapUploadedAttachment(payload: unknown, fallback: {
  filename: string;
  mimeType: string;
  sizeBytes: number;
}): UploadedAttachment {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const path = String(record.attachment_path ?? record.path ?? record.key ?? '');
  if (!path) throw new ApiError('O servidor não devolveu o caminho do anexo.', 500);
  return {
    attachment_path: path,
    attachment_name: String(record.attachment_name ?? record.filename ?? fallback.filename),
    attachment_mime_type: String(record.attachment_mime_type ?? record.mime_type ?? fallback.mimeType),
    attachment_size_bytes: Number(record.attachment_size_bytes ?? record.size_bytes ?? fallback.sizeBytes) || fallback.sizeBytes,
    attachment_url: typeof record.attachment_url === 'string' ? record.attachment_url : typeof record.url === 'string' ? record.url : null,
  };
}

export async function uploadParentAttachment(input: {
  studentId: string;
  filename: string;
  mimeType: string;
  contentBase64: string;
  sizeBytes: number;
}): Promise<UploadedAttachment> {
  const payload = await apiRequest<unknown>('/api/parent/messages/attachments', {
    method: 'POST',
    body: {
      student_id: input.studentId,
      filename: input.filename,
      mime_type: input.mimeType,
      content_base64: input.contentBase64,
    },
  });
  return mapUploadedAttachment(payload, input);
}

export async function uploadStaffAttachment(input: {
  studentId: string;
  guardianId: string;
  filename: string;
  mimeType: string;
  contentBase64: string;
  sizeBytes: number;
}): Promise<UploadedAttachment> {
  const payload = await apiRequest<unknown>('/api/parent-messages/attachments', {
    method: 'POST',
    body: {
      student_id: input.studentId,
      guardian_id: input.guardianId,
      filename: input.filename,
      mime_type: input.mimeType,
      content_base64: input.contentBase64,
    },
  });
  return mapUploadedAttachment(payload, input);
}

export async function fetchMobileMe(token: string, organizationId?: string | null): Promise<MobileMeResponse> {
  try {
    const payload = await apiRequest<unknown>('/api/mobile/me', {
      token,
      organizationId: organizationId ?? null,
    });
    return normalizeMobileMe(payload);
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) {
      throw error;
    }
  }

  let authUser: { id: string; email: string | null } | null = null;
  let authOrganizations: Organization[] = [];
  try {
    const auth = await fetchAuthMe(token);
    authUser = auth.user;
    authOrganizations = auth.organizations;
  } catch {
    authOrganizations = [];
  }

  let parentMe: ParentMe | null = null;
  try {
    parentMe = await fetchParentProfile(token);
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 403 && error.status !== 404 && error.status !== 400)) {
      throw error;
    }
  }

  const fallback = mobileMeFromAuthAndParent({
    authUser,
    authOrganizations,
    parentMe,
  });

  if (!fallback.has_parent_access && fallback.staff_memberships.length === 0) {
    throw new ApiError('Nenhuma escola vinculada a esta conta.', 403);
  }
  return fallback;
}

function asArrayPayload<T>(payload: unknown): T[] {
  return asArray<T>(payload);
}

async function requestWithFallback<T>(primary: string, fallbacks: string[]): Promise<T> {
  try {
    return await apiRequest<T>(primary);
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }
  let lastError: unknown;
  for (const path of fallbacks) {
    try {
      return await apiRequest<T>(path);
    } catch (error) {
      lastError = error;
      if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new ApiError('Recurso indisponível.', 404);
}

export async function fetchStaffConversations(search?: string | null): Promise<StaffConversation[]> {
  try {
    const payload = await apiRequest<unknown>(staffConversationsPath(search));
    if (payload && typeof payload === 'object' && Array.isArray((payload as { conversations?: unknown }).conversations)) {
      return (payload as { conversations: StaffConversation[] }).conversations;
    }
    return asArrayPayload<StaffConversation>(payload);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function fetchStaffThread(studentId: string, guardianId: string): Promise<ChatMessage[]> {
  const payload = await apiRequest<unknown>(staffThreadPath(studentId, guardianId));
  if (payload && typeof payload === 'object' && Array.isArray((payload as { messages?: unknown }).messages)) {
    return (payload as { messages: ChatMessage[] }).messages;
  }
  return asArrayPayload<ChatMessage>(payload);
}

export async function sendStaffMessage(
  body: string,
  studentId: string,
  guardianId: string,
  attachment?: ChatAttachmentFields | null,
): Promise<ChatMessage | void> {
  return apiRequest('/api/parent-messages', {
    method: 'POST',
    body: staffMessageBody(body, studentId, guardianId, attachment),
  });
}

export async function fetchStaffClasses(): Promise<StaffClass[]> {
  try {
    const payload = await requestWithFallback<unknown>('/api/staff/classes', ['/api/entities/Class?sort=name&limit=200']);
    return asArrayPayload<Record<string, unknown>>(payload).map((row) => ({
      id: String(row.id ?? ''),
      name: String(row.name ?? 'Turma'),
      grade: (row.grade as string | null) ?? null,
    })).filter((row) => row.id);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function fetchStaffStudents(classId?: string | null): Promise<StaffStudent[]> {
  const query = classId ? `?class_id=${encodeURIComponent(classId)}` : '';
  try {
    const payload = await apiRequest<unknown>(`/api/staff/students${query}`);
    return asArrayPayload<Record<string, unknown>>(payload).map((row) => ({
      id: String(row.id ?? row.student_id ?? ''),
      name: String(row.name ?? row.student_name ?? 'Aluno'),
      class_id: (row.class_id as string | null) ?? classId ?? null,
      class_name: (row.class_name as string | null) ?? null,
      photo_url: (row.photo_url as string | null) ?? null,
    })).filter((row) => row.id);
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }

  if (!classId) return [];
  const [enrollments, students] = await Promise.all([
    apiRequest<unknown>(`/api/entities/ClassEnrollment?class_id=${encodeURIComponent(classId)}&status=ativo`).catch(() => []),
    apiRequest<unknown>('/api/entities/Student?status=ativo&limit=500').catch(() => []),
  ]);
  const names = new Map(
    asArrayPayload<Record<string, unknown>>(students).map((row) => [String(row.id ?? ''), String(row.name ?? 'Aluno')]),
  );
  return asArrayPayload<Record<string, unknown>>(enrollments)
    .map((row) => {
      const id = String(row.student_id ?? '');
      return {
        id,
        name: names.get(id) || 'Aluno',
        class_id: classId,
        class_name: null,
        photo_url: null,
      };
    })
    .filter((row) => row.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export async function fetchStaffDailyAgenda(classId: string, date: string): Promise<DailyAgendaEntry[]> {
  const query = `class_id=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`;
  try {
    return asArrayPayload<DailyAgendaEntry>(
      await requestWithFallback(`/api/staff/daily-agenda?${query}`, [`/api/academic/daily-agenda?${query}`]),
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function saveStaffDailyAgenda(input: {
  student_id: string;
  class_id: string;
  recorded_date: string;
  feeding?: string | null;
  sleep?: string | null;
  hygiene?: string | null;
  parent_note?: string | null;
}): Promise<DailyAgendaEntry> {
  try {
    return await apiRequest<DailyAgendaEntry>('/api/staff/daily-agenda', { method: 'POST', body: input });
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }
  return apiRequest<DailyAgendaEntry>('/api/academic/daily-agenda', { method: 'POST', body: input });
}

export async function fetchStaffAttendance(classId: string, date: string): Promise<StaffAttendanceRow[]> {
  const query = `class_id=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`;
  try {
    return asArrayPayload<StaffAttendanceRow>(
      await requestWithFallback(`/api/staff/attendance?${query}`, [
        `/api/entities/AttendanceRecord?class_id=${encodeURIComponent(classId)}&recorded_date=${encodeURIComponent(date)}`,
      ]),
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function saveStaffAttendance(input: {
  class_id: string;
  date: string;
  records: { student_id: string; status: string; id?: string | null }[];
}): Promise<void> {
  try {
    await apiRequest('/api/staff/attendance', { method: 'POST', body: input });
    return;
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }

  for (const record of input.records) {
    if (record.id) {
      await apiRequest(`/api/entities/AttendanceRecord/${record.id}`, {
        method: 'PATCH',
        body: { status: record.status },
      }).catch(async (error) => {
        if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
          await apiRequest('/api/entities/AttendanceRecord', {
            method: 'POST',
            body: {
              class_id: input.class_id,
              student_id: record.student_id,
              recorded_date: input.date,
              status: record.status,
            },
          });
          return;
        }
        throw error;
      });
    } else {
      await apiRequest('/api/entities/AttendanceRecord', {
        method: 'POST',
        body: {
          class_id: input.class_id,
          student_id: record.student_id,
          recorded_date: input.date,
          status: record.status,
        },
      });
    }
  }
}

export async function fetchStaffOccurrences(filters?: { classId?: string | null; studentId?: string | null }): Promise<StaffOccurrence[]> {
  const query = new URLSearchParams();
  if (filters?.classId) query.set('class_id', filters.classId);
  if (filters?.studentId) query.set('student_id', filters.studentId);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const fallbackQuery = new URLSearchParams();
  if (filters?.classId) fallbackQuery.set('class_id', filters.classId);
  if (filters?.studentId) fallbackQuery.set('student_id', filters.studentId);
  fallbackQuery.set('sort', '-occurred_at');
  try {
    return asArrayPayload<StaffOccurrence>(
      await requestWithFallback(`/api/staff/occurrences${suffix}`, [`/api/entities/Occurrence?${fallbackQuery.toString()}`]),
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function createStaffOccurrence(input: {
  class_id: string;
  student_id: string;
  type: string;
  title: string;
  description?: string | null;
  occurred_at?: string | null;
}): Promise<StaffOccurrence> {
  try {
    return await apiRequest<StaffOccurrence>('/api/staff/occurrences', { method: 'POST', body: input });
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }
  return apiRequest<StaffOccurrence>('/api/entities/Occurrence', {
    method: 'POST',
    body: {
      ...input,
      visible_to_guardian: true,
    },
  });
}

export async function fetchStaffAnnouncements(): Promise<Announcement[]> {
  try {
    return asArrayPayload<Announcement>(
      await requestWithFallback('/api/staff/announcements', ['/api/entities/Announcement?sort=-created_at&limit=100']),
    );
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return [];
    throw error;
  }
}

export async function createStaffAnnouncement(input: {
  title: string;
  body: string;
  audience: 'all' | 'parents' | 'class';
  class_id?: string | null;
}): Promise<Announcement> {
  try {
    return await apiRequest<Announcement>('/api/staff/announcements', { method: 'POST', body: input });
  } catch (error) {
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 405)) throw error;
  }
  return apiRequest<Announcement>('/api/entities/Announcement', { method: 'POST', body: input });
}

export async function registerPushToken(token: string, platform: string): Promise<void> {
  const body = { token, expo_push_token: token, platform };
  try {
    await apiRequest('/api/parent/push-tokens', { method: 'POST', body });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      try {
        await apiRequest('/api/parent/push-token', { method: 'POST', body });
      } catch (inner) {
        if (inner instanceof ApiError && inner.status === 404) return;
        throw inner;
      }
      return;
    }
    throw error;
  }
}

export async function unregisterPushToken(token: string): Promise<void> {
  try {
    await apiRequest('/api/parent/push-tokens', { method: 'DELETE', body: { token, expo_push_token: token } });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) return;
    throw error;
  }
}

export async function fetchPushPreferences(): Promise<PushPreferences> {
  try {
    const payload = await apiRequest<unknown>('/api/parent/push-preferences');
    return normalizePushPreferences(payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return normalizePushPreferences(null);
    }
    throw error;
  }
}

export async function updatePushPreferences(preferences: PushPreferences): Promise<PushPreferences> {
  try {
    const payload = await apiRequest<unknown>('/api/parent/push-preferences', {
      method: 'PATCH',
      body: preferences,
    });
    return normalizePushPreferences(payload ?? preferences);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return preferences;
    throw error;
  }
}
